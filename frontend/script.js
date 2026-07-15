function getParamsConfig(id) {
    const card = document.getElementById(`card-${id}`);
    const path = card.getAttribute('data-path');
    const paramsAttr = card.getAttribute('data-params');
    const paramsArray = paramsAttr ? paramsAttr.split(',') : [];
    return { path, paramsArray };
}

function updateUrl(id) {
    const { path, paramsArray } = getParamsConfig(id);
    const baseUrl = window.location.origin;
    const queryArgs = [];

    paramsArray.forEach(param => {
        const el = document.getElementById(`input-${param}-${id}`);
        if (el && el.value) queryArgs.push(`${param}=${encodeURIComponent(el.value)}`);
    });

    const queryString = queryArgs.length > 0 ? `?${queryArgs.join('&')}` : '';
    const fullUrl = `${baseUrl}${path}${queryString}`;
    document.getElementById(`url-text-${id}`).innerText = fullUrl;
    return fullUrl;
}

// Build all URLs on page load
document.addEventListener('DOMContentLoaded', () => {
    for (let i = 1; i <= 6; i++) updateUrl(i);
});

async function runTest(id) {
    const fullUrl = updateUrl(id);
    const responseContainer = document.getElementById(`res-${id}`);
    const codeBlock = responseContainer.querySelector('code');
    const button = event.currentTarget;

    responseContainer.style.display = 'block';
    codeBlock.textContent = '⏳ FETCHING ' + fullUrl;
    codeBlock.className = '';
    button.disabled = true;
    button.querySelector('span').innerText = '⏳ LOADING...';

    try {
        const response = await fetch(fullUrl);
        const data = await response.json();
        codeBlock.textContent = JSON.stringify(data, null, 2);
        codeBlock.className = 'language-json';
        if (window.Prism) Prism.highlightElement(codeBlock);
    } catch (err) {
        codeBlock.textContent = `ERROR:\n${err.message}`;
        codeBlock.className = '';
    } finally {
        button.disabled = false;
        button.querySelector('span').innerText = '▶ RUN REQUEST';
    }
}
