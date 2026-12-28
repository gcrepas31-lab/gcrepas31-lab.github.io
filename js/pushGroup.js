/** Una burbuja por evento o liga. El historial vive en la notificación visible. */
(function (root) {
  const MAX_LINES = 8;

  function groupKey(data) {
    const eventId = String((data && data.eventId) || "").trim();
    const serieId = String((data && data.serieId) || "").trim();
    if (eventId) return "event:" + eventId;
    if (serieId) return "league:" + serieId;
    return "";
  }

  function eventLabel(body, fallback) {
    const text = String(body || "");
    const curly = text.match(/“([^”]+)”/);
    if (curly && curly[1]) return curly[1];
    const straight = text.match(/"([^"]+)"/);
    if (straight && straight[1]) return straight[1];
    return fallback || "FixtureGo";
  }

  function lineOf(title, body) {
    const cleanTitle = String(title || "").trim();
    const cleanBody = String(body || "").trim();
    if (!cleanTitle || cleanTitle === cleanBody) return cleanBody;
    return cleanTitle + ": " + cleanBody;
  }

  async function showGroupedPush(registration, payload) {
    if (!registration || typeof registration.showNotification !== "function") return;
    const src = (payload && payload.data) || {};
    const note = (payload && payload.notification) || {};
    const title = String(src.title || note.title || "FixtureGo");
    const body = String(src.body || note.body || "");
    if (!body) return;
    const key = groupKey(src);
    const tag = key || ("msg:" + Date.now() + ":" + Math.random().toString(16).slice(2));
    let lines = [];
    if (key && typeof registration.getNotifications === "function") {
      try {
        const existing = await registration.getNotifications({ tag });
        const prev = existing && existing[0] && existing[0].data && existing[0].data.lines;
        if (Array.isArray(prev)) lines = prev.filter((item) => String(item || "").trim());
      } catch (_) {}
    }
    const line = lineOf(title, body);
    if (lines[lines.length - 1] !== line) lines.push(line);
    if (lines.length > MAX_LINES) lines = lines.slice(lines.length - MAX_LINES);
    const bubbleTitle = key ? eventLabel(body, title) : title;
    const bubbleBody = lines.length === 1 ? lines[0] : lines.join("\n");
    await registration.showNotification(bubbleTitle, {
      body: bubbleBody,
      icon: "/logo-fixturego.jpg",
      tag,
      renotify: true,
      data: {
        eventId: src.eventId || "",
        serieId: src.serieId || "",
        type: src.type || "",
        lines,
      },
    });
  }

  root.fixtureGoShowGroupedPush = showGroupedPush;
})(typeof self !== "undefined" ? self : window);
