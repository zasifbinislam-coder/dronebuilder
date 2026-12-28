/** The drafting-paper band every page opens with: what the page is, and the one thing to play with. */
export default function PageHead({ title, lead, children }: { title: React.ReactNode; lead?: React.ReactNode; children?: React.ReactNode }) {
  return (<header className="page-head"><div className="wrap"><h1>{title}</h1>{lead && <p className="lead">{lead}</p>}{children}</div></header>);
}
