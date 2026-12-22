import { UserManagementView } from "../../../components/user-management-view";

export default function AdminTeachersPage() {
  return (
    <UserManagementView
      title="Guru"
      subtitle="Kelola akun guru pembimbing dan admin sekolah"
      endpoint="/api/teachers"
      idLabel="NIP"
      showClassField={false}
    />
  );
}
