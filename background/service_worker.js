chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "FETCH_WEBSITE") {
    fetchWebsiteData(request.url)
      .then(data => sendResponse({ success: true, data }))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true;
  }
});

async function fetchWebsiteData(url) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
      }
    });
    clearTimeout(timeoutId);

    const xRobotsTag = response.headers.get('x-robots-tag') || '';
    if (!response.ok) {
      return {
        html: null,
        finalUrl: response.url || url,
        redirected: response.redirected,
        status: response.status,
        xRobotsTag,
        error: `HTTP ${response.status}`,
        isBlocked: true
      };
    }

    const html = await response.text();
    return {
      html,
      finalUrl: response.url || url,
      redirected: response.redirected,
      status: response.status,
      xRobotsTag,
      isBlocked: false
    };
  } catch (error) {
    clearTimeout(timeoutId);
    return {
      html: null,
      finalUrl: url,
      redirected: false,
      status: 0,
      xRobotsTag: '',
      error: error.name === 'AbortError' ? 'Timeout (8s)' : error.message,
      isBlocked: true
    };
  }
}
