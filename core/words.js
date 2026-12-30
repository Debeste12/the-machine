// THE MACHINE // WOORDENLIJST: 256 gewone Engelse woorden, elk met andere eerste vier letters. Eén woord = één byte.
// Makkelijk voor te lezen aan de telefoon. Gebruikt door het herkenningswoord (feature 91).
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const LIST = `apple anchor arrow autumn badge baker balcony banana barrel basket beach beard bicycle biscuit blanket blossom boat bottle bread bridge broom bucket butter cabin cactus camel candle carpet castle cellar chair cherry
    chimney circus clock cloud clover coffee compass copper corner cotton crayon cricket crown curtain daisy dancer desert diamond dinner doctor dolphin donkey dragon drawer drum eagle early earth echo eight elbow elephant
    engine evening factory falcon farmer feather fence fiddle finger flower flute forest fossil frog garden garlic ghost giant ginger giraffe glove goat golden grape guitar hammer harbor harvest hazel hedge helmet honey
    hotel house hunter iceberg indigo insect iron island ivory jacket jelly jewel jigsaw jungle kettle keyhole kitchen kitten koala ladder lantern lemon leopard letter library lily lizard lobster lucky lunch magnet mango
    marble meadow melon mirror monkey morning mountain museum music napkin nephew noodle north notebook nutmeg oasis ocean olive onion orange orchard otter oyster paddle paint palace panda paper parrot pebble pencil pepper
    piano pillow pirate planet plum pocket poem pony potato pumpkin purple puzzle quarter queen quiet rabbit radio rainbow raven ribbon river robin rocket roof rope rubber saddle sailor salmon sandal saturn scarf
    school scissors shadow shark shell silver sister sleep snail sofa spider spoon spring square stairs statue stone storm sugar summer sunday swan table tailor teapot temple theater thumb tiger tomato tooth tower
    tractor train trumpet tulip tunnel turtle twelve umbrella uncle valley vanilla velvet village violin volcano wagon walnut water whale wheel whisper willow window winter wizard wolf wooden yellow yogurt zebra zero zipper`.split(/\s+/);
  const AT = new Map(LIST.map((w, i) => [w.slice(0, 4), i]));
  // vier letters zijn genoeg: "eleph" is elephant. Onbekend woord = -1
  const at = w => { const i = AT.get(String(w).toLowerCase().slice(0, 4)); return i == null ? -1 : i; };
  C.words = { LIST, at };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
