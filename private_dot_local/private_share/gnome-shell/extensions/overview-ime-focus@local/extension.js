import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

// GNOME 51 focuses the search entry only on raw key events, so text that an
// input method such as fcitx5-skk commits leaves it unfocused
export default class OverviewImeFocusExtension extends Extension {
    enable() {
        this._text = Main.overview.searchEntry.clutter_text;
        this._changedId = this._text.connect('text-changed', () => {
            if (Main.overview.visible && this._text.text !== '' && !this._text.has_key_focus())
                this._text.grab_key_focus();
        });
    }

    disable() {
        this._text.disconnect(this._changedId);
        this._text = null;
    }
}
