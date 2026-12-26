// Fixed, monochrome paths. User-provided names never enter SVG markup.
const paths={
 lock:'M6 10h12a1 1 0 0 1 1 1v9H5v-9a1 1 0 0 1 1-1ZM8 10V7a4 4 0 1 1 8 0v3m-4 4v2',
 down:'m6 9 6 6 6-6',
 shield:'M12 3 4 6v5q0 6 8 10 8-4 8-10V6ZM8.5 12l2.5 2.5 4.5-5',
 hourglass:'M5 3h14M5 21h14M7 3v4l10 10v4M17 3v4L7 17v4M8 18h8',
 sleep:'M19 16A9 9 0 0 1 8 5a8.5 8.5 0 1 0 11 11ZM14 4h6l-6 6h6',
 heat:'M12 2c1 6-6 8-3 13-2-1-3-3-3-5-6 12 15 16 13 2l-3 2q2-7-4-12Z',
 check:'m5 12 5 5L20 6',
 medal:'M7 14 5 22l7-3 7 3-2-8M19 9a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM9 9l2 2 4-4',
 Combat:'M12 2v4m10 6h-4m-6 10v-4M2 12h4m14 0a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM11 12h2',
 Victories:'M6 17 3 6l5 4 4-7 4 7 5-4-3 11ZM7 21h10',
 Career:'M4 19h16M5 15l5-6 3 3 6-8m-5 0h5v5',
 'Game modes':'M9 4 3 8v8l6 4 6-4V8ZM15 4l6 4v8l-6 4',
 'Pen mastery':'M4 20l2-6L17 3l4 4-11 11ZM14 6l4 4M6 14l4 4',
 'Power mastery':'M14 2 4 14h7l-1 8 10-12h-7Z'
};
export function symbol(name){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
 svg.setAttribute('class','pf-symbol');
 const path=document.createElementNS(svg.namespaceURI,'path');
 path.setAttribute('d',paths[name]||paths.medal);svg.append(path);return svg;
}
