// Two inked, cel-shaded pens. SVG keeps the illustration sharp at any size.
export function cover() {
  document.getElementById('cover').innerHTML =
    `<svg viewBox="0 0 650 574" fill="none" stroke-linejoin="round" stroke-linecap="round">
 <defs>
 <pattern id="hatch" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(28)"><path d="M0 0V6" stroke="var(--pf-art-line)" stroke-width="2" opacity=".36"/></pattern>
 <pattern id="dots" patternUnits="userSpaceOnUse" width="9" height="9"><circle r="1.85" cx="4" cy="4" fill="var(--pf-art-mid)" opacity=".4"/></pattern>
 <path id="spark" d="M0 -26Q3 -3 21 0Q3 3 0 26Q-3 3 -21 0Q-3 -3 0 -26Z" stroke="var(--pf-art-line)" stroke-width="3" fill="var(--action)"/>
 <g id="nib">
 <path d="M-239 -16H-266L-321 -5V5L-266 17H-239Z" fill="var(--pf-art-metal)" stroke="var(--pf-art-line)" stroke-width="5"/>
 <path d="M-319 -3L-262 -13V-6Z" fill="#fff"/>
 <path d="M-315 2L-260 3V14Z" fill="var(--pf-art-mid)"/>
 <path d="M-326 -1H-316M-267 -15V14M-257 -15V16" stroke="var(--pf-art-line)" stroke-width="4"/>
 </g>
 </defs>
 <g transform="translate(325 287)">
 <circle r="228" fill="var(--pf-art-mid)" opacity=".29"/>
 <path fill="url(#dots)" d="M-236 0Q-223 -213 46 -240L-79 42L233 -51Q203 183 19 222L-164 153Z"/>
 <path d="M-271 -42Q-80 -194 175 -186Q362 -168 234 -32M218 2L202 33" stroke="var(--sketch)" stroke-dasharray="9 10" stroke-width="3"/>
 <path d="M-154 191Q45 257 260 101Q315 64 301 17" stroke="var(--sketch)" stroke-width="3" stroke-dasharray="8 10"/>
 <path d="M276 54L302 13L316 50" stroke="var(--sketch)" stroke-width="4"/>
 <path d="M-295 -113Q-133 -150 -32 -101Q-219 -145 -284 -46L-214 -66Q-198 -76 -174 -65Q-338 37 -135 177Q-330 105 -278 -47L-314 -21Z" fill="var(--pf-art-mid)"/>
 <path d="M-185 194Q38 246 213 74L177 85Q282 11 225 -106Q302 -22 250 55L298 28Q157 222 -91 219Z" fill="var(--pf-art-mid)"/>
 <path d="M-214 197Q-59 267 118 196M-303 92Q-257 177 -150 196" stroke="var(--sketch)" stroke-width="3"/>
 <g class="pf-depth-mid"><g class="burst">
 <path d="M-25 -87L30 -243L43 -96L117 -161L88 -55L278 -77L133 -11L242 46L88 43L146 181L48 84L-7 253L-34 83L-117 162L-91 60L-271 79L-116 1L-215 -52L-73 -40L-126 -177Z" fill="var(--action)" stroke="var(--pf-art-line)" stroke-width="4"/>
 <path d="M8 -81L32 -192L31 -47L91 -114L62 -27L220 -65L84 0L168 29L46 18L95 102L28 49L-6 183L-20 43L-69 105L-59 33L-190 58L-78 -3L-128 -32L-34 -24L-78 -113Z" fill="var(--pf-art-highlight)"/>
 </g></g>
 <g class="pf-depth-front"><g transform="rotate(39) translate(13 4)" stroke="var(--pf-art-line)" stroke-width="5">
 <g class="red-pen">
 <use href="#nib"/>
 <path fill="var(--pf-art-mid)" d="M-255 -23H248Q265 -21 265 0Q265 21 248 23H-255Z"/>
 <path fill="var(--pf-art-shadow)" d="M-252 4H259L248 20H-252Z" stroke="none"/>
 <path d="M-248 -14H241" stroke="var(--pf-art-highlight)" stroke-width="6"/>
 <path d="M-248 -23H-157V23H-248Z" fill="var(--pf-art-shadow)"/>
 <path d="M-247 -21H-160V20H-247Z" stroke="none" fill="url(#hatch)"/>
 <path d="M-232 -22V22M-218 -22V22M-204 -22V22M-190 -22V22M-176 -22V22"/>
 <path d="M72 -22V22M88 -22V22M225 -22V22"/>
 <path d="M218 -21V-38H97Q85 -37 85 -25H198V-21Z" fill="var(--pf-art-metal)"/>
 <path d="M268 -12H282V12H268" fill="var(--pf-art-metal)"/>
 </g></g></g>
 <g transform="rotate(-42) translate(0 14)">
 <path d="M-260 45H260L290 14H-225Z" fill="var(--pf-art-line)" opacity=".22"/>
 </g>
 <g class="pf-depth-near"><g transform="rotate(-42)" stroke="var(--pf-art-line)" stroke-width="5">
 <g class="blue-pen">
 <path d="M-296 -17H-253V17H-296Q-302 -3 -296 -17Z" fill="var(--pf-art-mid)"/>
 <path d="M-269 -24H127V24H-269Z" fill="var(--action)"/>
 <path d="M-265 -5H101V10H-265Z" fill="var(--pf-art-shadow)" stroke-width="3"/>
 <path d="M-266 -15H120" stroke="#fff" stroke-width="7"/>
 <path d="M-261 18H104" stroke="var(--pf-art-metal)"/>
 <path d="M-252 -24V24M89 -24V24M76 -24V24" stroke-width="3"/>
 <path d="M-22 -24H44V24H-22Z" fill="var(--pf-art-highlight)"/>
 <path d="M-11 14L6 -14M3 14L20 -14M17 14L34 -14" stroke="var(--pf-art-mid)" stroke-width="7"/>
 <path d="M94 -30H278Q304 -30 304 0Q304 30 278 30H94Z" fill="var(--action)"/>
 <path d="M98 9H300Q295 27 278 27H98Z" fill="var(--pf-art-shadow)" stroke="none"/>
 <path d="M102 -19H268L287 -12" stroke="var(--pf-art-highlight)" stroke-width="7"/>
 <path d="M275 -30V-52H45Q22 -51 26 -34L49 -36L55 -41H249V-30Z" fill="var(--pf-art-metal)"/>
 <path d="M90 -29V29M102 -29V29M279 -28V28"/>
 <path d="M212 29H262V-28H212Z" fill="url(#hatch)" stroke="none"/>
 <path d="M-261 -52H-83M-306 -41H-212M-211 47H-138M162 55H290" stroke="var(--sketch)" stroke-width="3"/>
 </g></g></g>
 <g fill="var(--pf-art-highlight)" stroke="var(--pf-art-line)" stroke-width="3">
 <path d="M-54 -42L-91 -103L-38 -68L-28 -113L-9 -50Z"/>
 <path d="M23 50L75 79L51 94L80 128L18 95Z"/>
 </g>
 <use href="#spark" x="-248" y="97"/><use href="#spark" x="87" y="-218"/><use href="#spark" transform="translate(158 215) scale(.75)"/>
 <use href="#spark" transform="translate(-167 -227) scale(.68)"/>
 <g fill="var(--pf-art-mid)"><circle cx="-250" cy="-169" r="7"/><circle cx="-269" cy="-150" r="3"/><circle cx="-92" cy="235" r="8"/><circle cx="-118" cy="229" r="4"/></g>
 <g fill="var(--action)"><circle cx="273" cy="-127" r="11"/><circle cx="288" cy="-153" r="4"/><circle cx="258" cy="-159" r="5"/></g>
 </g></svg>`;
}
