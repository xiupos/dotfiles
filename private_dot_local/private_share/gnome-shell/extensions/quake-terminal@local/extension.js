import GLib from "gi://GLib";
import Meta from "gi://Meta";
import Shell from "gi://Shell";
import { Extension } from "resource:///org/gnome/shell/extensions/extension.js";
import * as Main from "resource:///org/gnome/shell/ui/main.js";

// The first one installed is used
const APP_IDS = [
  "footclient.desktop",
  "org.gnome.Ptyxis.desktop",
  "org.gnome.Console.desktop",
  "org.gnome.Terminal.desktop",
];
const SHORTCUT = "F12";
const WIDTH = 0.9;
const HEIGHT = 0.5;

// A minimal quake-terminal@diegodario88.github.io with its settings built in
export default class QuakeTerminalExtension extends Extension {
  enable() {
    // grab_accelerator needs no GSettings schema, unlike Main.wm.addKeybinding
    this._action = global.display.grab_accelerator(
      SHORTCUT,
      Meta.KeyBindingFlags.IGNORE_AUTOREPEAT,
    );
    this._binding = Meta.external_binding_name_for_action(this._action);
    Main.wm.allowKeybinding(
      this._binding,
      Shell.ActionMode.NORMAL |
        Shell.ActionMode.OVERVIEW |
        Shell.ActionMode.POPUP,
    );
    this._acceleratorId = global.display.connect(
      "accelerator-activated",
      (_display, action) => {
        if (action === this._action) this._toggle();
      },
    );
  }

  disable() {
    global.display.disconnect(this._acceleratorId);
    global.display.ungrab_accelerator(this._action);
    Main.wm.allowKeybinding(this._binding, Shell.ActionMode.NONE);
    this._stopLaunch();
    this._stopShow();
    this._window?.disconnectObject(this);
    this._window = null;
  }

  _toggle() {
    const window = this._window;
    if (this._launchId || this._pending) return;
    if (!window) {
      this._launch();
    } else if (window.has_focus()) {
      Main.wm.skipNextEffect(window.get_compositor_private());
      window.minimize();
    } else {
      this._fit(window);
      this._show(window);
    }
  }

  _launch() {
    const appSystem = Shell.AppSystem.get_default();
    const app = APP_IDS.map((id) => appSystem.lookup_app(id)).find((a) => a);
    if (!app) return;

    // footclient windows belong to the foot server, so a new window is the one not seen before
    const known = new Set(app.get_windows());
    this._app = app;
    this._launchId = app.connect("windows-changed", () => {
      const window = app.get_windows().find((w) => !known.has(w));
      if (window) {
        this._stopLaunch();
        this._adopt(window);
      }
    });
    this._launchTimeoutId = GLib.timeout_add_seconds(
      GLib.PRIORITY_DEFAULT,
      5,
      () => {
        this._launchTimeoutId = 0;
        this._stopLaunch();
        return GLib.SOURCE_REMOVE;
      },
    );
    // Ptyxis and Console only raise their running window when launched plainly
    if (app.app_info.list_actions().includes("new-window"))
      app.launch_action("new-window", 0, -1);
    else app.launch(0, -1, Shell.AppLaunchGpu.APP_PREF);
  }

  _stopLaunch() {
    if (this._launchId) this._app.disconnect(this._launchId);
    if (this._launchTimeoutId) GLib.Source.remove(this._launchTimeoutId);
    this._launchId = this._launchTimeoutId = 0;
    this._app = null;
  }

  _adopt(window) {
    this._window = window;
    // Overview, Alt+Tab, and the dash read this JS property
    Object.defineProperty(window, "skip_taskbar", {
      value: true,
      configurable: true,
    });
    window.stick();
    window.make_above();
    window.connectObject(
      "unmanaging",
      () => Main.wm.skipNextEffect(window.get_compositor_private()),
      "unmanaged",
      () => {
        this._stopShow();
        this._window = null;
      },
      this,
    );

    // Keep it invisible until it has its final size. GNOME places a new window when it
    // shows it, and on Wayland a resize lands only after the client redraws. foot rounds
    // the size to whole cells, so take the first resize after fitting, whatever its size
    const actor = window.get_compositor_private();
    actor.opacity = 0;
    Main.wm.skipNextEffect(actor);
    const reveal = () => {
      this._stopShow();
      actor.opacity = 255;
      this._show(window);
    };
    const fit = () => {
      this._fit(window);
      window.connectObject("size-changed", reveal, this._pending);
      this._showTimeoutId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 500, () => {
        this._showTimeoutId = 0;
        reveal();
        return GLib.SOURCE_REMOVE;
      });
    };
    this._pending = {};
    if (actor.is_mapped()) fit();
    else window.connectObject("shown", fit, this._pending);
  }

  _stopShow() {
    if (this._pending) this._window?.disconnectObject(this._pending);
    if (this._showTimeoutId) GLib.Source.remove(this._showTimeoutId);
    this._showTimeoutId = 0;
    this._pending = null;
  }

  _fit(window) {
    const monitor = global.display.get_current_monitor();
    const area = window.get_work_area_for_monitor(monitor);
    const width = Math.round(area.width * WIDTH);
    window.move_to_monitor(monitor);
    if (window.is_maximized()) window.unmaximize();
    window.move_resize_frame(
      false,
      area.x + Math.round((area.width - width) / 2),
      area.y,
      width,
      Math.round(area.height * HEIGHT),
    );
  }

  _show(window) {
    if (window.minimized)
      Main.wm.skipNextEffect(window.get_compositor_private());
    Main.activateWindow(window);
  }
}
