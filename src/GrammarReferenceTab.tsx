import GrammarReference from "./GrammarReference";
import { grammarArticles, grammarGroups } from "./grammar-data";

export default function GrammarReferenceTab({
  initialArticleId,
}: {
  initialArticleId?: string;
}) {
  return (
    <GrammarReference
      articles={grammarArticles}
      groups={grammarGroups}
      initialArticleId={initialArticleId}
    />
  );
}
