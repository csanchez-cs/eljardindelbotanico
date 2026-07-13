exports.handler = async function(event) {
  const allowedHosts = ["www.airbnb.es", "airbnb.es", "www.airbnb.com", "airbnb.com"];
  const sourceUrl = event.queryStringParameters ? event.queryStringParameters.url : "";

  if(!sourceUrl){
    return buildResponse(400, "Missing calendar URL");
  }

  let calendarUrl;
  try{
    calendarUrl = new URL(sourceUrl);
  } catch(error){
    return buildResponse(400, "Invalid calendar URL");
  }

  if(calendarUrl.protocol !== "https:" || !allowedHosts.includes(calendarUrl.hostname)){
    return buildResponse(400, "Calendar host is not allowed");
  }

  try{
    const response = await fetch(calendarUrl.toString(), {
      headers: {
        "Accept": "text/calendar,*/*;q=0.8",
        "User-Agent": "ElJardinDelBotanico/1.0 (+https://www.eljardindelbotanico.es)"
      }
    });
    const text = await response.text();

    if(!response.ok){
      return buildResponse(response.status, text || "Calendar download failed");
    }

    if(text.indexOf("BEGIN:VCALENDAR") === -1){
      return buildResponse(502, "The remote response is not a valid iCal calendar");
    }

    return {
      statusCode: 200,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "public, max-age=900",
        "Content-Type": "text/calendar; charset=utf-8"
      },
      body: text
    };
  } catch(error){
    return buildResponse(502, "Calendar proxy could not reach the remote server");
  }
};

function buildResponse(statusCode, message){
  return {
    statusCode: statusCode,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "no-store",
      "Content-Type": "text/plain; charset=utf-8"
    },
    body: message
  };
}
