import type { Spec } from "@/db/schema";

export function Specs({ specs }: { specs: Spec[] }) {
  return (
    <section>
      <h2 className="text-2xl tracking-tight">Specs</h2>
      <table className="mt-5 w-full border-t border-line text-left">
        <tbody>
          {specs.map((s) => (
            <tr key={s.label} className="border-b border-line align-top">
              <th scope="row" className="w-2/5 py-3.5 pr-6 font-normal text-muted">{s.label}</th>
              <td className="py-3.5 wrap-anywhere">{s.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
