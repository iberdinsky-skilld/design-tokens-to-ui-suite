/** Registers the built-in emitters and re-exports the registry API. */

import { registerEmitter } from "./registry.js";
import { uiSkinsCssVariablesEmitter } from "./ui-skins-css-variables.js";
import { uiSkinsThemesEmitter } from "./ui-skins-themes.js";
import { cssVarsEmitter } from "./css-vars.js";
import { daisyuiThemeCssEmitter } from "./daisyui-theme-css.js";

registerEmitter(uiSkinsCssVariablesEmitter);
registerEmitter(uiSkinsThemesEmitter);
registerEmitter(cssVarsEmitter);
registerEmitter(daisyuiThemeCssEmitter);

export {
  registerEmitter,
  getEmitter,
  listEmitters,
  emitterIds,
} from "./registry.js";
export type { Emitter, EmitterContext } from "./types.js";
