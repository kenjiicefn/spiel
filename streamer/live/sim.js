// npm run sim  ->  Server im Testmodus (Simulator statt TikTok)
process.argv.push("--test");
require("./server");
