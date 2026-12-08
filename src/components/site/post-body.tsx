/**
 * Blog body format: blank-line separated paragraphs; a line starting with "## " is a heading.
 * Rendered as React text nodes only, so a post can never inject HTML or script. Shared by the public
 * post page and the editor preview so what you preview is exactly what visitors get.
 * An image is a block that is exactly `![alt text](/media/<id>)`; only images uploaded through the editor are accepted.
 */
const IMAGE = /^!\[([^\]\n]{0,200})\]\(\/media\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\)$/i;
export function PostBody({ text }: { text: string }) {
  return (
    <>
      {text.split(/\n{2,}/).filter((b) => b.trim()).map((blk, i) => {
        const img = IMAGE.exec(blk.trim());
        // eslint-disable-next-line @next/next/no-img-element
        if (img) return <img key={i} src={`/media/${img[2]}`} alt={img[1]} loading="lazy" className="my-6 max-h-[28rem] w-full rounded-xl object-cover" />;
        return blk.startsWith("## ")
          ? <h2 key={i} className="mb-3 mt-8 text-xl font-semibold">{blk.slice(3)}</h2>
          : <p key={i} className="my-4 whitespace-pre-line leading-relaxed text-neutral-700">{blk}</p>;
      })}
    </>
  );
}
