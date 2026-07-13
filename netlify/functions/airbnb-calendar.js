exports.handler = async function handler(event) {
  const calendarUrl = getCalendarUrl(event);

  if (!calendarUrl) {
    return {
      statusCode: 400,
      headers: getHeaders(),
      body: "Invalid Airbnb calendar URL"
    };
  }

  try {
    const response = await fetch(calendarUrl, {
      headers: {
        "accept": "text/calendar,*/*",
        "user-agent": "Mozilla/5.0 El Jardin del Botanico availability calendar"
      }
    });

    if (!response.ok) {
      return {
        statusCode: response.status,
        headers: getHeaders(),
        body: "Airbnb calendar could not be loaded"
      };
    }

    const calendar = await response.text();

    return {
      statusCode: 200,
      headers: getHeaders(),
      body: calendar
    };
  } catch (error) {
    return {
      statusCode: 502,
      headers: getHeaders(),
      body: "Airbnb calendar request failed"
    };
  }
};

function getCalendarUrl(event) {
  const rawUrl = event.queryStringParameters && event.queryStringParameters.url;
  if (!rawUrl) return "";

  try {
    const url = new URL(rawUrl);
    if (url.hostname !== "www.airbnb.es") return "";
    if (!url.pathname.startsWith("/calendar/ical/")) return "";
    if (!url.pathname.endsWith(".ics")) return "";
    return url.toString();
  } catch (error) {
    return "";
  }
}

function getHeaders() {
  return {
    "access-control-allow-origin": "*",
    "cache-control": "public, max-age=1800",
    "content-type": "text/calendar; charset=utf-8"
  };
}
