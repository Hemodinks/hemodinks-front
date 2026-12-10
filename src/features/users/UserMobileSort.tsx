import { MobileSort } from '../../shared/components/MobileSort';

type Props = { sortBy: string; sortDirection: 'asc' | 'desc'; onSortChange: (field: string) => void };
const options: [string, string][] = [['recent', 'Mais recentes'], ['nome', 'Nome'], ['perfil', 'Perfil']];

export function UserMobileSort(props: Props) {
  return <MobileSort {...props} options={options} className="users-mobile-sort" />;
}
