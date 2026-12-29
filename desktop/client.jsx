import {createRoot} from "react-dom/client";
import Home from "../app/page";
import "../app/globals.css";
import "../app/brief.css";
import "../app/ranks.css";
createRoot(document.getElementById("root")).render(<Home/>);
setInterval(()=>fetch("/alive").catch(()=>{}),20000);

import "../app/community.css";
