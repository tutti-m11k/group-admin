from fastapi import HTTPException
from .schemas import LevelBase

BACKGROUND_WIDTH_PX = 1920
BACKGROUND_HEIGHT_PX = 1080


def ensure_level_rules(level: LevelBase) -> None:
    """Raises HTTPException(400) when the level violates Story 1.1 rules."""
    if not level.background_image_url or not level.background_image_url.strip():
        raise HTTPException(status_code=400, detail="Tło poziomu musi być ustawione")

    if level.tile_size_px <= 0:
        raise HTTPException(status_code=400, detail="Tile size musi być dodatni")

    if BACKGROUND_WIDTH_PX % level.tile_size_px != 0 or BACKGROUND_HEIGHT_PX % level.tile_size_px != 0:
        raise HTTPException(
            status_code=400,
            detail="Tile size musi dzielić wymiary tła 1920x1080",
        )

    expected_width = BACKGROUND_WIDTH_PX // level.tile_size_px
    expected_height = BACKGROUND_HEIGHT_PX // level.tile_size_px
    if level.grid_width != expected_width or level.grid_height != expected_height:
        raise HTTPException(
            status_code=400,
            detail="Wymiary siatki muszą być zgodne z tłem 1920x1080 i tile size",
        )

    notes = [tile for tile in level.tiles if tile.type == "note"]
    if not (3 <= len(notes) <= 6):
        raise HTTPException(
            status_code=400, detail="Poziom musi mieć od 3 do 6 nutek włącznie"
        )

    spawn_tiles = [tile for tile in level.tiles if tile.type == "spawn"]
    if not spawn_tiles:
        raise HTTPException(status_code=400, detail="Poziom wymaga co najmniej jednego spawn")

    goal_tiles = [tile for tile in level.tiles if tile.type == "goal"]
    if not goal_tiles:
        raise HTTPException(status_code=400, detail="Poziom wymaga co najmniej jednej mety")

    seen_coords: set[tuple[int, int, int]] = set()
    for tile in level.tiles:
        if tile.col >= level.grid_width or tile.row >= level.grid_height:
            raise HTTPException(
                status_code=400,
                detail=f"Kafel {tile.type} ({tile.col},{tile.row}) wykracza poza siatkę",
            )
        coord = (tile.col, tile.row, tile.layer)
        if coord in seen_coords:
            raise HTTPException(
                status_code=400,
                detail=f"Kafel na pozycji ({tile.col},{tile.row}) warstwy {tile.layer} ma duplikat",
            )
        seen_coords.add(coord)
