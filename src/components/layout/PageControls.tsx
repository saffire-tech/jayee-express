import MobileTabBar from './MobileTabBar';
import { FloatingHelpButton } from '@/components/help/FloatingHelpButton';

/** Common navigation stays within each page's maintenance gate. */
export default function PageControls() {
  return <><MobileTabBar /><FloatingHelpButton /></>;
}
