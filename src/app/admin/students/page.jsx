import { UserManagementView } from "../../../components/user-management-view";

export default function AdminStudentsPage() {
  return (
    <UserManagementView
      title="Siswa"
      subtitle="Kelola akun siswa peserta PKL"
      endpoint="/api/students"
      idLabel="NIS"
      showClassField
    />
  );
}
