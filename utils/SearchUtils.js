function normalize(str) {
  if (!str) return "";

  return str
    .toLowerCase()
    .replace(/\(.*?\)/g, "")
    .replace(/-.*$/g, "")
    .replace(/remix|live|version|edit|explicit|clean/gi, "")
    .replace(/[^a-z0-9\s]/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

function similarity(a, b) {
  if (!a || !b) return 0;

  const longer = a.length > b.length ? a : b;
  const shorter = a.length > b.length ? b : a;

  let same = 0;
  for (let i = 0; i < shorter.length; i++) {
    if (longer[i] === shorter[i]) same++;
  }

  return same / longer.length;
}

module.exports = {
  normalize,
  similarity,
};


// // utils/SearchUtils.js

// function normalize(str = "") {
//   return str
//     .toLowerCase()
//     .replace(/\(.*?\)/g, "")          // remove brackets
//     .replace(/feat\.?|ft\.?/g, "")    // remove feat
//     .replace(/remastered|version|edit|live/g, "")
//     .replace(/[^a-z0-9\s]/g, "")      // remove symbols
//     .replace(/\s+/g, " ")
//     .trim();
// }

// // Simple similarity (you can upgrade later to fuse.js or levenshtein)
// function similarity(a, b) {
//   if (!a || !b) return 0;

//   const aWords = a.split(" ");
//   const bWords = b.split(" ");

//   let matches = 0;

//   for (const word of aWords) {
//     if (bWords.includes(word)) matches++;
//   }

//   return matches / Math.max(aWords.length, bWords.length);
// }

// module.exports = { normalize, similarity };