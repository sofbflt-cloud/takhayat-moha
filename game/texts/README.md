# Editable game text catalog

The game loads `game/texts/ar.json` at runtime through `game/features/text-loader.mjs`.

## Editing a phrase

The `texts` object maps the exact original phrase to the phrase shown in the game:

```json
{
  "texts": {
    "يلا نسوقو": "ابدأ القيادة",
    "إعدادات اللعبة": "الضبط"
  }
}
```

Keep the left-hand key (the original source phrase) unchanged and edit only its value. This preserves the connection to the original UI phrase and avoids editing the minified game bundle.

## Where the original phrases come from

- `game/assets/index-BKADp_PW.js`: compiled core game menus, missions, vehicle descriptions, map labels, and in-game messages.
- `game/features/ui.mjs`: the additional vehicle, controller, road, and HUD settings panel.
- `game/features/boot.mjs`, `road-systems.mjs`, and `vehicle-systems.mjs`: runtime notifications and driving-system messages.
- `game/index.html`: page title and accessible metadata.

The loader applies exact phrase matches to visible text nodes and common text attributes, including content created later and open Shadow DOM panels. Dynamic messages that combine changing values are kept intact unless their complete rendered phrase is present in the catalog.

This keeps the game bundle stable while making the displayed text easy to customize from one file.
