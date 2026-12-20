import LegalScreen from '../../components/LegalScreen';
import { privacySections } from '../../lib/legalContent';
export default function PrivacyScreen() { return <LegalScreen title="Privacy Policy" sections={privacySections} />; }
