import { legal, type LegalShell } from "@/components/marketing/Legal";

const MIT = `Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`;

/**
 * What KivoEdit sends to the browser that others wrote: the live preview's caption renderer (jassub, with libass and
 * its text libraries compiled to WebAssembly) and the caption fonts. Keep in step with package.json and public/fonts.
 */
/** The Open-source notices, drawn by the shell it's given: the old site's or the new one's (components/site/SiteLegal.tsx). */
export function LicensesDoc({ Shell }: { Shell: LegalShell }) {
  const l = legal();
  const fonts: Array<[string, string]> = [
    ["Anton, Archivo Black, Bangers, Bebas Neue, DM Serif Display, Great Vibes, Instrument Serif, Inter, Noto Sans Devanagari, Poppins, Titan One", "SIL Open Font License 1.1"],
    ["Luckiest Guy, Permanent Marker", "Apache License 2.0"],
  ];
  return (
    <Shell
      title="Open-source notices"
      updated="13 December 2026"
      intro={<>KivoEdit is built with open-source software. These are the projects whose code or files reach your browser, and the licences they come under.</>}
    >
      <h2>Caption renderer (live preview)</h2>
      <p>
        The editor&apos;s live preview draws captions and text with <strong>jassub 2.5.38</strong> (
        <a href="https://github.com/ThaUnknown/jassub">github.com/ThaUnknown/jassub</a>), under the MIT License:
      </p>
      <p className="font-medium text-snow">
        Copyright (c) 2021-2022 JASSUB contributors
        <br />
        Copyright (c) 2017-2021 JavascriptSubtitlesOctopus contributors
      </p>
      <pre className="mt-3 whitespace-pre-wrap rounded-xl border border-edge bg-white/60 p-4 text-[13px] leading-relaxed">{MIT}</pre>

      <h3>Libraries inside its WebAssembly module</h3>
      <p>
        jassub&apos;s WebAssembly module (<code>jassub-worker.wasm</code>) contains libass and the font and text-layout libraries it uses, compiled with
        Emscripten. The package declares these licences for that code: <code>LGPL-2.1-or-later AND (FTL OR GPL-2.0-or-later) AND MIT AND MIT-Modern-Variant AND ISC AND NTP AND Zlib AND BSL-1.0</code>.
      </p>
      <ul>
        <li>
          FreeType is used under the FreeType License: portions of this software are copyright © The FreeType Project (
          <a href="https://www.freetype.org">www.freetype.org</a>). All rights reserved.
        </li>
        <li>
          The LGPL-licensed code is served unmodified, in its own file, so it can be replaced. The module&apos;s source code and build scripts are at{" "}
          <a href="https://github.com/ThaUnknown/jassub">github.com/ThaUnknown/jassub</a> (release 2.5.38). We&apos;ll also send a copy on request: <a href={`mailto:${l.email}`}>{l.email}</a>.
        </li>
        <li>The full text of each licence is in that repository and at spdx.org/licenses.</li>
      </ul>

      <h3>Helpers jassub uses</h3>
      <table>
        <thead>
          <tr>
            <th>Package</th>
            <th>Licence</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="font-medium text-snow">abslink 1.3.1 (github.com/ThaUnknown/abslink)</td>
            <td>Apache License 2.0</td>
          </tr>
          <tr>
            <td className="font-medium text-snow">lfa-ponyfill 1.1.1 by ThaUnknown (github.com/ThaUnknown/lfa-ponyfill)</td>
            <td>MIT License (text above)</td>
          </tr>
        </tbody>
      </table>

      <h2>Fonts</h2>
      <p>
        Caption, look and interface fonts come from Google Fonts (<a href="https://github.com/google/fonts">github.com/google/fonts</a>). Each font&apos;s copyright notice
        and licence ship with it in that repository.
      </p>
      <table>
        <thead>
          <tr>
            <th>Fonts</th>
            <th>Licence</th>
          </tr>
        </thead>
        <tbody>
          {fonts.map(([n, lic]) => (
            <tr key={n}>
              <td className="font-medium text-snow">{n}</td>
              <td>{lic}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Shell>
  );
}
