import Workspace from '@/components/Workspace';
import { getStats, loadDocuments } from '@/lib/rag';

export default function Home() {
  const documents = loadDocuments();
  const stats = getStats();

  return <Workspace initialDocuments={documents} initialStats={stats} />;
}
