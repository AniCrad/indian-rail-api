import { Router } from "express";
import UserAgent from "user-agents";
import Prettify from "../utils/prettify.js";
import * as cheerio from 'cheerio';

const prettify = new Prettify();
const router = Router();

const ERAIL_BASE_URL = "https://erail.in";

function erailUrl(path, params = {}) {
  const url = new URL(path, ERAIL_BASE_URL);
  url.search = new URLSearchParams({
    ...params,
    DataSource: "0",
    Language: "0",
    Cache: "true",
  }).toString();
  return url;
}

function requireQuery(resp, name, value) {
  if (typeof value === "string" && value.trim()) return value.trim();
  resp.status(400).json({
    success: false,
    time_stamp: Date.now(),
    data: `Missing required query parameter: ${name}`,
  });
  return null;
}

function requireDate(resp, value) {
  if (typeof value !== "string" || !/^\d{2}-\d{2}-\d{4}$/.test(value)) {
    resp.status(400).json({
      success: false,
      time_stamp: Date.now(),
      data: "Date must use DD-MM-YYYY format",
    });
    return null;
  }

  const [day, month, year] = value.split("-").map(Number);
  const parsed = new Date(year, month - 1, day);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    resp.status(400).json({
      success: false,
      time_stamp: Date.now(),
      data: "Date must be a valid calendar date",
    });
    return null;
  }
  return [String(day).padStart(2, "0"), String(month).padStart(2, "0"), String(year)];
}

async function fetchText(url, options = {}) {
  const response = await fetch(url, options);
  if (!response.ok) {
    throw new Error(`Upstream returned HTTP ${response.status}`);
  }
  return response.text();
}

function sendUpstreamError(resp, error) {
  console.error(error);
  return resp.status(502).json({
    success: false,
    time_stamp: Date.now(),
    data: "Unable to retrieve railway data from the upstream service",
  });
}

router.get("/getTrain", async (req, resp) => {
  const trainNo = requireQuery(resp, "trainNo", req.query.trainNo);
  if (!trainNo) return;
  try {
    const data = await fetchText(erailUrl("/rail/getTrains.aspx", { TrainNo: trainNo }));
    const json = prettify.CheckTrain(data);
    resp.json(json);
  } catch (e) {
    sendUpstreamError(resp, e);
  }
});

router.get("/betweenStations", async (req, resp) => {
  const from = requireQuery(resp, "from", req.query.from);
  if (!from) return;
  const to = requireQuery(resp, "to", req.query.to);
  if (!to) return;
  try {
    const userAgent = new UserAgent();
    const data = await fetchText(erailUrl("/rail/getTrains.aspx", {
      Station_From: from,
      Station_To: to,
    }), {
      method: "GET",
      headers: { "User-Agent": userAgent.toString() },
    });
    const json = prettify.BetweenStation(data);
    resp.json(json);
  } catch (error) {
    sendUpstreamError(resp, error);
  }
});

router.get("/getTrainOn", async (req, resp) => {
  const arr = [];
  const retval = {};
  const from = requireQuery(resp, "from", req.query.from);
  if (!from) return;
  const to = requireQuery(resp, "to", req.query.to);
  if (!to) return;
  const date = requireDate(resp, req.query.date);
  if (!date) return;
  try {
    const userAgent = new UserAgent();
    const data = await fetchText(erailUrl("/rail/getTrains.aspx", {
      Station_From: from,
      Station_To: to,
    }), {
      method: "GET",
      headers: { "User-Agent": userAgent.toString() },
    });
    const json = prettify.BetweenStation(data);
    if (!json["success"]) {
      resp.json(json);
      return;
    }
    const [DD, MM, YYYY] = date;
    const day = prettify.getDayOnDate(DD, MM, YYYY);
    json["data"].forEach((ele, ind) => {
      if (ele["train_base"]["running_days"][day] == 1) arr.push(ele);
    });
    retval["success"] = true;
    retval["time_stamp"] = Date.now();
    retval["data"] = arr;
    resp.json(retval);
  } catch (err) {
    sendUpstreamError(resp, err);
  }
});

router.get("/getRoute", async (req, resp) => {
  const trainNo = requireQuery(resp, "trainNo", req.query.trainNo);
  if (!trainNo) return;
  try {
    let data = await fetchText(erailUrl("/rail/getTrains.aspx", { TrainNo: trainNo }));
    let json = prettify.CheckTrain(data);
    if (!json["success"]) {
      resp.json(json);
      return;
    }
    data = await fetchText(erailUrl("/data.aspx", {
      Action: "TRAINROUTE",
      Password: "2012",
      Data1: json.data.train_id,
      Data2: "0",
    }));
    json = prettify.GetRoute(data);
    resp.json(json);
  } catch (err) {
    sendUpstreamError(resp, err);
  }
});

router.get("/stationLive", async (req, resp) => {
  const code = requireQuery(resp, "code", req.query.code);
  if (!code) return;
  try {
    const data = await fetchText(erailUrl(`/station-live/${encodeURIComponent(code)}`));
    const $ = cheerio.load(data)
    let json = prettify.LiveStation($);
    resp.json(json)
  } catch (err) {
    sendUpstreamError(resp, err);
  }
});

router.get("/pnrstatus",async(req,resp)=>{
  const pnrnumber = requireQuery(resp, "pnr", req.query.pnr);
  if (!pnrnumber) return;
  try {
    //inspired from RobinKumar5986 (pull request #3)
    const url = new URL(`/pnr-status/${encodeURIComponent(pnrnumber)}`, "https://www.confirmtkt.com");
    let data = await fetchText(url);
    let json = prettify.PnrStatus(data);
    resp.json(json)
  } catch (error) {
    sendUpstreamError(resp, error);
  }

})


export default router;
