import { ActionBridgeClient } from "./runtime/action-transport.js";
window.traceguardBridge = url => new ActionBridgeClient(url, "Traceguard Desk");
