export function matches(c={},s={}) {return Object.entries(c).every(([k,v])=>k==='$any'?v.some(x=>matches(x,s)):k==='$not'?!matches(v,s):s[k]===v);}
