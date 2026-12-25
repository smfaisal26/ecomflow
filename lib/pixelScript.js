// The script a company puts on its website. Runs in the visitor's browser, so nothing secret goes in here.
function client(cfg) {
  if (window.ecomflowLoaded) return;
  window.ecomflowLoaded = true;

  function cookie(name) {
    var m = document.cookie.match(new RegExp("(?:^|; )" + name + "=([^;]*)"));
    return m ? decodeURIComponent(m[1]) : "";
  }
  // Set on the widest domain the browser accepts, like Meta's own pixel does
  function setCookie(name, value) {
    var parts = location.hostname.split(".");
    for (var i = parts.length - 2; i >= 0; i--) {
      document.cookie = name + "=" + encodeURIComponent(value) + ";path=/;max-age=7776000;SameSite=Lax;domain=" + parts.slice(i).join(".");
      if (cookie(name) === value) return;
    }
    document.cookie = name + "=" + encodeURIComponent(value) + ";path=/;max-age=7776000;SameSite=Lax";
  }
  function newId() {
    return Date.now().toString(36) + "." + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
  }

  // WooCommerce puts a private order key in the thank-you page address
  function pageUrl() {
    var u = new URL(location.href);
    u.searchParams.delete("key");
    return u.href;
  }

  var fbclid = new URLSearchParams(location.search).get("fbclid");
  if (fbclid && cookie("_fbc").split(".").slice(3).join(".") !== fbclid) setCookie("_fbc", "fb.1." + Date.now() + "." + fbclid);
  if (!cookie("_fbp")) setCookie("_fbp", "fb.1." + Date.now() + "." + Math.floor(Math.random() * 1e10));

  /* Meta's standard pixel loader */
  !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version="2.0";n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,"script","https://connect.facebook.net/en_US/fbevents.js");
  window.fbq("init", cfg.pixelId);

  function track(name, data, eventId) {
    data = data || {};
    if (cfg.off.indexOf(name) >= 0) return; // switched off on this website
    if (name === "Purchase" && !cfg.browserPurchase) return; // the server reports it when the order is confirmed
    eventId = String(eventId || newId());
    window.fbq("trackSingle", cfg.pixelId, name, data, { eventID: eventId });
    if (!cfg.server || cfg.events.indexOf(name) < 0) return; // Purchase reaches the server with the order itself
    var body = JSON.stringify({ name: name, eventId: eventId, url: pageUrl(), fbp: cookie("_fbp"), fbc: cookie("_fbc"), custom: data });
    // text/plain avoids an extra CORS preflight request
    fetch(cfg.endpoint, { method: "POST", body: body, headers: { "Content-Type": "text/plain" }, keepalive: true, credentials: "omit" }).catch(function () {});
  }

  function run(call) {
    if (call && call[0] === "track") track(call[1], call[2], call[3]);
  }
  var waiting = window.ecomflow && window.ecomflow.length ? window.ecomflow : [];
  window.ecomflow = {
    push: run,
    track: track,
    // Send these fields together with the order
    visitor: function () {
      return { fbp: cookie("_fbp"), fbc: cookie("_fbc"), userAgent: navigator.userAgent, sourceUrl: pageUrl() };
    },
  };
  track("PageView");
  for (var i = 0; i < waiting.length; i++) run(waiting[i]);
}

export const pixelScript = (cfg) => `(${client.toString()})(${JSON.stringify(cfg).replace(/</g, "\\u003c")});`;
