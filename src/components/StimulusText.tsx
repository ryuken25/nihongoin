import { Furigana } from "@/components/Furigana";
import { splitStimulusText } from "@/lib/stimulus-text";

/** Teks bacaan dengan ganti baris asli. Baris berpemisah ｜ tampil sebagai tabel. */
export function StimulusText({ text, enabled }: { text: string; enabled: boolean }) {
  return (
    <div className="flex flex-col gap-3 leading-loose" lang="ja">
      {splitStimulusText(text).map((block, index) => {
        if (block.kind === "lines") {
          return (
            <p key={index} className="break-words">
              {block.lines.map((line, lineIndex) => (
                <span key={lineIndex} className="block min-h-[1em]"><Furigana text={line} enabled={enabled} /></span>
              ))}
            </p>
          );
        }
        // Lebih dari tiga kolom tidak muat di HP, jadi tiap baris menjadi satu kelompok bertumpuk.
        const wide = block.rows[0]!.length > 3;
        return (
          <table key={index} className="w-full border-collapse border-y-2 border-ink/60 text-left">
            <tbody className={wide ? "max-md:block" : undefined}>
              {block.rows.map((cells, rowIndex) => (
                <tr key={rowIndex} className={`border-b-2 border-line last:border-b-0 ${wide ? "max-md:block max-md:py-2" : ""}`}>
                  {cells.map((cell, cellIndex) => {
                    const className = `break-words py-1.5 pr-3 align-top ${wide ? "max-md:block max-md:py-0" : ""}`;
                    const content = <Furigana text={cell} enabled={enabled} />;
                    return cellIndex === 0
                      ? <th key={cellIndex} scope="row" className={`${className} font-medium`}>{content}</th>
                      : <td key={cellIndex} className={className}>{content}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        );
      })}
    </div>
  );
}
