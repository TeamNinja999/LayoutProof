import {readFileSync, writeFileSync} from "node:fs";
import {detect} from "../dist/detect.js";
// The child frame uses exactly the same detection code as the CLI.
const sample = readFileSync("examples/broken.html","utf8").replace("</html>", `<style>
html {scrollbar-width:none}
html.fixed #tracks {width:auto}
html.fixed #trip {width:auto;overflow:visible;white-space:normal}
html.fixed #time {position:static}
html.fixed section {flex-wrap:wrap;gap:6px}
html.fixed #notice {display:none}
</style>
<script>
window.inspectLayout = ${detect.toString()};
document.querySelector("#book").onclick = function () { this.textContent = "Joined (demo)"; };
</script>
</html>`);
writeFileSync("docs/sample.html",sample);
