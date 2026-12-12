/**
 * 全国図鑑の最後の番号（第9世代・モモワロウまで）。
 * PokeAPI の pokemon-species 件数に合わせる。新しい世代が増えたらここを更新する
 */
export const MAX_POKEMON_ID = 1025;

/** 1〜MAX_POKEMON_ID の中からランダムに図鑑番号を選ぶ */
export function randomPokemonId(): number {
  return Math.floor(Math.random() * MAX_POKEMON_ID) + 1;
}

export function getPokemonId(name: string): number {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return (hash % MAX_POKEMON_ID) + 1;
}

export function getPokemonSprite(id: number): string {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
}
