// THE MACHINE // VERBORGEN KANAAL (feature 62): een waarschuwing die eruitziet als saaie systeemregels.
// Zit er iemand naast of achter je, dan schreeuwt The Machine niet "THREAT", maar schrijft ze gewone statusregels.
// De eerste letters van de woorden vormen het bericht: één regel per woord. Getallen en tekens tellen niet mee.
//   "GATEWAY OK 0x3F // NODE ..."  ->  G O N ...
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const U = C.util;
  const BANK = {
    A: "ADAPTER ARRAY ARCHIVE ASYNC AGENT ALLOCATION", B: "BUFFER BACKUP BRIDGE BLOCK BASELINE BATCH", C: "CACHE CLUSTER CHANNEL CORE CLOCK CHECKSUM", D: "DRIVER DAEMON DISK DATA DELTA DISPATCH",
    E: "ENDPOINT ENGINE ENTROPY EVENT ENCODER EXPORT", F: "FIRMWARE FRAME FILTER FABRIC FALLBACK FLUSH", G: "GATEWAY GRAPH GRID GROUP GUARD GAIN", H: "HOST HANDLER HEAP HASH HEARTBEAT HUB",
    I: "INDEX INTERFACE INPUT IMAGE INTERVAL INTEGRITY", J: "JOB JOURNAL JITTER JOIN JUNCTION JACKET", K: "KERNEL KEY KEEPALIVE KNOT KILOBYTE KIT", L: "LINK LATENCY LAYER LOADER LOCK LOGGER",
    M: "MODULE MEMORY MIRROR MONITOR MATRIX MOUNT", N: "NODE NETWORK NAMESPACE NOMINAL NOISE NTP", O: "OUTPUT OFFSET OVERLAY OPTIMAL OBJECT OPERATOR", P: "PORT PACKET PROCESS PAGE PIPELINE PROBE",
    Q: "QUEUE QUOTA QUERY QUORUM QUARTZ QUANTUM", R: "ROUTER REGISTER RUNTIME REPLICA REFRESH RESOLVER", S: "SENSOR SOCKET STORAGE SESSION SCHEDULER SYNC", T: "THREAD TIMER TOKEN TABLE TRANSPORT THROUGHPUT",
    U: "UPLINK UPDATE UTILITY USAGE UNIT UPTIME", V: "VOLUME VECTOR VERSION VOLTAGE VALIDATOR VIRTUAL", W: "WORKER WATCHDOG WRITE WINDOW WRAPPER WARMUP", X: "XML XFER XDR XOR XTAL XMIT", Y: "YIELD YAML YIELDED YOKE", Z: "ZONE ZERO ZIP ZFS",
  };
  const bank = Object.fromEntries(Object.keys(BANK).map(k => [k, BANK[k].split(" ")]));
  const DIGIT = ["ZERO", "ONE", "TWO", "THREE", "FOUR", "FIVE", "SIX", "SEVEN", "EIGHT", "NINE"];
  const MAX_WORDS = 6;
  // alleen letters; cijfers worden woorden, accenten vallen weg
  function normal(msg) {
    return String(msg).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/CAM_(\d+_)?/g, " ").replace(/\d/g, d => ` ${DIGIT[+d]} `).replace(/[^A-Z]+/g, " ").trim().split(/\s+/).filter(Boolean).slice(0, MAX_WORDS);
  }
  // -> regels die elk één woord dragen; dezelfde seed geeft dezelfde regels
  function encode(msg, seed) {
    const rnd = U.mulberry32(seed == null ? U.hash32(String(msg)) : seed), hex = () => "0x" + Math.floor(rnd() * 256).toString(16).toUpperCase().padStart(2, "0");
    return normal(msg).map(word => {
      let last = "";
      const words = [...word].map(ch => { let w; do w = bank[ch][Math.floor(rnd() * bank[ch].length)]; while (w === last && bank[ch].length > 1); last = w; return w; });
      const cut = words.length > 4 ? 2 + Math.floor(rnd() * (words.length - 3)) : -1;            // lange regels krijgen een // ergens in het midden
      return words.map((w, i) => (i === cut ? "// " : "") + w).join(" ") + ` ${rnd() < .5 ? hex() : (rnd() * 100).toFixed(1) + "%"}`;
    });
  }
  const decode = lines => (Array.isArray(lines) ? lines : String(lines).split("\n")).map(l => l.split(/\s+/).filter(w => /^[A-Z]/i.test(w)).map(w => w[0].toUpperCase()).join("")).filter(Boolean).join(" ");
  // het kortste bericht dat nog zegt wat er is: soort, wie, waar
  function brief(ev) {
    const cam = ev.cam ? String(ev.cam).replace(/^CAM_(S?\d+_)?/, "").replace(/_/g, " ") : "";
    const what = { WEAPON: "WEAPON", CASE: "THREAT", NUMBER: "NUMBER", ACCESS: "BREACH", CAMERA: "BLIND", ANOMALY: "WATCH", SUBJECT: "WATCH" }[ev.cat] || "ALERT";
    return [what, ev.who || "", cam].filter(Boolean).join(" ");
  }
  C.covert = { BANK: bank, normal, encode, decode, brief };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
