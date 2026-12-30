// The same layer sizes and selected fonts as the native NT. Apply scaling once,
// on the line; individual word controls inherit typography rather than re-scale.
export function installPapyrusStyle(doc){
 if(doc.querySelector('#db-papyrus-style'))return;
 const s=doc.createElement('style');s.id='db-papyrus-style';
 s.textContent=`
 .db-papyrus-group,.db-papyrus-panel,.db-papyrus-native{min-width:0;max-width:100%;overflow-wrap:anywhere}
 .db-papyrus-group h3{font:700 .95rem/1.3 system-ui,sans-serif;margin:.15rem 0 .45rem;color:var(--ink,currentColor)}
 .db-papyrus-group section{margin:.45rem 0;min-width:0}
 .db-papyrus-group [hidden],.db-papyrus-native[hidden],.db-papyrus-controls[hidden]{display:none!important}
 .db-papyrus-label{display:block;text-transform:uppercase;letter-spacing:.09em;color:var(--muted,#626966);font:750 .68rem/1.4 system-ui,sans-serif;margin:.6rem 0 .2rem}
 .db-papyrus-line{margin:0;white-space:normal;line-height:1.65;overflow-wrap:anywhere;font-family:var(--reader-english-font,var(--cc-ntEnglish,Georgia,serif));font-size:calc(1.23rem * var(--reader-english-scale,var(--cc-ntEnglish-scale,1)))}
 [data-papyrus-layer=original]>.db-papyrus-line{font-family:var(--reader-greek-font,var(--cc-ntGreek,"Noto Serif",Georgia,serif));font-size:calc(1.48rem * var(--reader-greek-scale,var(--cc-ntGreek-scale,1)));line-height:1.7}
 :is(html[data-db-greek-script=majuscule],[data-db-greek-script=majuscule]) [data-papyrus-layer=original]>.db-papyrus-line{font-family:DBManuscriptGreek,"Noto Serif",Georgia,serif!important}
 [data-papyrus-layer=transliteration]>.db-papyrus-line{font-size:calc(1.02rem * var(--reader-english-scale,var(--cc-ntEnglish-scale,1)));font-style:italic;color:var(--muted,#626966)}
 [data-papyrus-layer=literal]>.db-papyrus-line{font-size:calc(1.06rem * var(--reader-english-scale,var(--cc-ntEnglish-scale,1)));border-inline-start:3px solid var(--accent2,#bda55e);background:var(--literal,transparent);padding:.35rem .65rem;border-radius:0 8px 8px 0}
 .db-papyrus-group .db-papyrus-token.papyrus-editorial-label{font-style:italic; text-decoration:underline dotted;} .db-papyrus-token{display:inline;border:0;padding:0 .025em;margin:0;min-width:0;min-height:0;font:inherit;color:inherit;background:transparent;text-align:inherit;white-space:normal;cursor:pointer;text-decoration:underline dotted;text-decoration-thickness:1px;text-underline-offset:.15em}
 .db-papyrus-token.papyrus-reconstructed{border-radius:.14em;color:var(--muted,#626966)}
 .db-papyrus-token.papyrus-uncertain,.db-papyrus-token.papyrus-mixed{text-decoration:underline dashed}
 .db-papyrus-token.papyrus-gap{cursor:help;color:var(--muted,#626966)}
 .db-papyrus-token:focus-visible{outline:2px solid var(--accent,#286b52);outline-offset:2px}
 .db-papyrus-token.db-papyrus-active{background:#ffd268!important;color:#251900!important}
 .db-papyrus-word-note{display:block;margin:.35rem 0;padding:.45rem .6rem;border:1px solid var(--line,#ccc);border-radius:.35rem;font:normal .86rem/1.45 system-ui,sans-serif;overflow-wrap:anywhere}
 .db-papyrus-word-note[hidden]{display:none!important}
 .db-papyrus-notes{padding-top:.3rem;margin:.6rem 0 0;font:normal .83rem/1.5 system-ui,sans-serif}
 .db-papyrus-notes p{margin:.35rem 0}.db-papyrus-notes pre{white-space:pre-wrap;overflow-wrap:anywhere}
 .db-papyrus-notes summary{cursor:pointer;color:var(--accent,currentColor)}
 .db-papyrus-source a{color:var(--accent,currentColor)}
 .db-papyrus-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:1rem;max-width:100%;align-items:start}
 .db-papyrus-grid.db-papyrus-only{grid-template-columns:minmax(0,1fr)}
 .db-papyrus-grid:not(.db-papyrus-only)>.db-papyrus-panel{border-inline-start:1px solid var(--line,#ccc);padding-inline-start:1rem}
 .db-papyrus-panel{padding:.45rem 0;max-width:100%;font:normal 1rem/1.55 system-ui,sans-serif}
 .db-papyrus-panel>.db-papyrus-group+.db-papyrus-group{margin-top:.8rem;padding-top:.6rem;border-top:1px solid var(--line,#ccc)}
 .db-papyrus-empty{font:normal .88rem/1.45 system-ui,sans-serif;color:var(--muted,#626966)}
 .db-papyrus-compact-grid{margin-bottom:1rem}
 .db-papyrus-compact-grid>.db-papyrus-native>.compact-reading{height:auto;margin-bottom:0}
 .db-papyrus-compact-grid>.db-papyrus-panel{background:var(--paper,var(--card,transparent));border:1px solid var(--line,#ccc);border-radius:12px;padding:.8rem}
 .db-papyrus-compact-grid:not(.db-papyrus-only)>.db-papyrus-panel{padding:.8rem}
 .db-papyrus-compact-grid .db-papyrus-line,.chapter-verse .db-papyrus-line{font-size:calc(1.08rem * var(--reader-english-scale,var(--cc-ntEnglish-scale,1)))}
 .db-papyrus-compact-grid [data-papyrus-layer=original]>.db-papyrus-line,.chapter-verse [data-papyrus-layer=original]>.db-papyrus-line{font-size:calc(1.16rem * var(--reader-greek-scale,var(--cc-ntGreek-scale,1)))}
 .db-papyrus-compact-grid [data-papyrus-layer=transliteration]>.db-papyrus-line,.chapter-verse [data-papyrus-layer=transliteration]>.db-papyrus-line{font-size:calc(.92rem * var(--reader-english-scale,var(--cc-ntEnglish-scale,1)))}
 .db-papyrus-controls{border:1px solid var(--line,#ccc);border-radius:.5rem;margin:.55rem 0;padding:.5rem;max-width:100%;min-width:0}
 .db-papyrus-controls legend{font:650 .83rem system-ui,sans-serif;padding:0 .2rem}
 .db-papyrus-controls label{display:inline-flex;align-items:center;flex-wrap:wrap;gap:.3rem;margin:.2rem .6rem .2rem 0;min-height:36px;font:.83rem system-ui,sans-serif;color:var(--ink,currentColor)}
 .db-papyrus-controls select{font:inherit;background:var(--paper,var(--card,transparent));color:var(--ink,currentColor);border:1px solid var(--line,#ccc);border-radius:.35rem;max-width:100%;padding:.25rem .35rem}
 .db-papyrus-controls .db-papyrus-status{font:.8rem/1.4 system-ui,sans-serif;color:var(--muted,currentColor);margin:.2rem 0}
 @media(max-width:650px){.db-papyrus-grid{grid-template-columns:minmax(0,1fr)}.db-papyrus-grid:not(.db-papyrus-only)>.db-papyrus-panel{border-inline-start:0;border-top:1px solid var(--line,#ccc);padding-inline-start:0;padding-top:.65rem}.db-papyrus-compact-grid:not(.db-papyrus-only)>.db-papyrus-panel{padding:.7rem}.db-papyrus-controls label{min-height:44px}}
 `;
 doc.head.append(s);
}
// Wrapping only existing layer nodes preserves their IDs, handlers and native
// reader state. Restoration removes our own panel and restores source nodes.
export function mountParallel(card,nodes,{only=false,compact=false}={}){
 const doc=card.ownerDocument;
 let grid=card.querySelector(':scope > .db-papyrus-grid');
 if(!grid){
  const first=nodes[0];if(!first)return null;
  grid=doc.createElement('div');grid.className='db-papyrus-grid';
  const original=doc.createElement('div');original.className='db-papyrus-native';
  const panel=doc.createElement('aside');panel.className='db-papyrus-panel';panel.setAttribute('aria-label','Independent papyrus witness');
  first.before(grid);grid.append(original,panel);original.append(...nodes);
 }
 grid.classList.toggle('db-papyrus-only',only);grid.classList.toggle('db-papyrus-compact-grid',compact);
 grid.querySelector(':scope > .db-papyrus-native').hidden=only;
 return grid.querySelector(':scope > .db-papyrus-panel');
}
export function clearParallel(grid){const base=grid.querySelector(':scope > .db-papyrus-native');if(base)grid.before(...base.childNodes);grid.remove();}
