// node make-data.mjs <count> <seed> > items.json
let s = Number(process.argv[3] ?? 1);
const r = () => ((s = (s * 48271) % 2147483647) / 2147483647);
const w = ["Oak", "Pine", "Blue", "Red", "Soft", "Large", "Mini", 'Wide 3" ', "Old, worn"], k = ["Chair", "Lamp", "Table", "Rug", "Shelf"];
const n = Number(process.argv[2] ?? 6000);
console.log(JSON.stringify(Array.from({ length: n }, (_, i) => ({ id: i + 1, name: `${w[(r() * w.length) | 0]} ${k[(r() * k.length) | 0]} ${(r() * 500) | 0}`, category: `cat-${(r() * 12) | 0}`, price: Math.round(r() * 200) / 2 }))));
