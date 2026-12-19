import GrammarReference from "./GrammarReference";
import { grammarArticles, grammarGroups } from "./grammar-data";

export default function GrammarReferenceTab() {
  return <GrammarReference articles={grammarArticles} groups={grammarGroups} />;
}
