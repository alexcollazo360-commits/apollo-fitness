import LegalScreen from '../../components/LegalScreen';
import { termsSections } from '../../lib/legalContent';
export default function TermsScreen() { return <LegalScreen title="Terms of Service" sections={termsSections} />; }
