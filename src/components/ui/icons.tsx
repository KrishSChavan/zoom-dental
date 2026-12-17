// A small hand-drawn set: 20px grid, 1.5px line. Decorative, so labels live on the button.
const Icon = ({ d, size = 20, line = 1.5 }: { d: string; size?: number; line?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={line} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
export const CloseIcon = () => <Icon d="M5 5l10 10M15 5L5 15" />;
export const ArrowLeft = () => <Icon d="M16 10H4M9 5l-5 5 5 5" />;
export const ArrowRight = () => <Icon d="M4 10h12M11 5l5 5-5 5" />;
export const TrashIcon = () => <Icon d="M4 6h12M8 6V4h4v2M5.500 6l.700 10.500h7.600L14.500 6M8.500 9v4.500M11.500 9v4.500" />;
export const PlusIcon = () => <Icon d="M10 4v12M4 10h12" />;
export const MinusIcon = () => <Icon d="M4 10h12" />;
export const BagIcon = () => <Icon d="M4 7h12l-.8 9.2H4.800L4 7zM7 7V5.800a3 3 0 016 0V7" />;
export const MoreIcon = () => <Icon d="M4 10h.010M10 10h.010M16 10h.010" line={2.75} />;
export const MenuIcon = () => <Icon d="M3 7h14M3 13h14" />;
export const SearchIcon = () => <Icon d="M9 14.500a5.500 5.500 0 100-11 5.500 5.500 0 000 11zM13 13l4 4" />;
export const CheckIcon = () => <Icon d="M4 10.500l4 4 8-9" />;
export const ChevronDown = () => <Icon d="M5 8l5 5 5-5" size={16} />;
export const PinIcon = () => <Icon d="M10 17.500s5.500-4.700 5.500-9a5.500 5.500 0 00-11 0c0 4.300 5.500 9 5.500 9zM10 10.300a1.900 1.900 0 100-3.800 1.900 1.900 0 000 3.800z" />;
