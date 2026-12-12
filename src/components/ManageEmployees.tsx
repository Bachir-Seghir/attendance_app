
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
    apiRequest,
    getEmployees,
    type Employee,
    type Department,
} from "../services/api";

interface ManageEmployeesProps {
    departments: Department[];
    onEmployeesChanged: () => Promise<void>;
}

export default function ManageEmployees({
    departments,
    onEmployeesChanged,
}: ManageEmployeesProps) {
    const { t } = useTranslation();
    const [employees, setEmployees] = useState<Employee[]>([]);
    const [isOpen, setIsOpen] = useState(false);
    const [showInactive, setShowInactive] = useState(false);

    const [editingId, setEditingId] = useState<number | null>(null);
    const [name, setName] = useState("");
    const [post, setPost] = useState("");
    const [departmentId, setDepartmentId] = useState("");

    const [isLoading, setIsLoading] = useState(false);
    const [busyId, setBusyId] = useState<number | null>(null);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const loadEmployees = async () => {
        setIsLoading(true);
        setError("");

        try {
            const data = await getEmployees(true);
            setEmployees(data);
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : t("manageEmployees.loadError")
            );
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        if (!isOpen) return;

        let cancelled = false;

        const loadInitialEmployees = async () => {
            setIsLoading(true);
            setError("");

            try {
                const data = await getEmployees(true);
                if (!cancelled) {
                    setEmployees(data);
                }
            } catch (err) {
                if (!cancelled) {
                    setError(
                        err instanceof Error
                            ? err.message
                            : t("manageEmployees.loadError")
                    );
                }
            } finally {
                if (!cancelled) {
                    setIsLoading(false);
                }
            }
        };

        void loadInitialEmployees();

        return () => {
            cancelled = true;
        };
    }, [isOpen, t]);

    const resetForm = () => {
        setEditingId(null);
        setName("");
        setPost("");
        setDepartmentId("");
        setError("");
    };

    const handleEdit = (employee: Employee) => {
        setEditingId(employee.id);
        setName(employee.name);
        setPost(employee.post ?? "");
        setDepartmentId(String(employee.departmentId));
        setError("");
        setSuccess("");
    };

    const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        const trimmedName = name.trim();
        const trimmedPost = post.trim();
        const parsedDepartmentId = Number(departmentId);

        if (!trimmedName || trimmedName.length > 100) {
            setError(t("manageEmployees.nameLength"));
            return;
        }

        if (!Number.isInteger(parsedDepartmentId) || parsedDepartmentId <= 0) {
            setError(t("manageEmployees.validDepartment"));
            return;
        }

        if (trimmedPost.length > 100) {
            setError(t("manageEmployees.postLength"));
            return;
        }

        setIsLoading(true);
        setError("");
        setSuccess("");

        try {
            if (editingId !== null) {
                await apiRequest(`/employees/${editingId}`, {
                    method: "PATCH",
                    body: JSON.stringify({
                        name: trimmedName,
                        post: trimmedPost,
                        departmentId: parsedDepartmentId,
                    }),
                });

                setSuccess(t("manageEmployees.updated"));
            } else {
                await apiRequest("/employees", {
                    method: "POST",
                    body: JSON.stringify({
                        name: trimmedName,
                        post: trimmedPost,
                        departmentId: parsedDepartmentId,
                    }),
                });

                setSuccess(t("manageEmployees.added"));
            }

            resetForm();
            await loadEmployees();
            await onEmployeesChanged();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : t("manageEmployees.saveError")
            );
        } finally {
            setIsLoading(false);
        }
    };

    const handleDeactivate = async (employee: Employee) => {
        if (
            !window.confirm(
                t("manageEmployees.confirmDeactivate", { name: employee.name })
            )
        ) {
            return;
        }

        setBusyId(employee.id);
        setError("");
        setSuccess("");

        try {
            await apiRequest(`/employees/${employee.id}`, {
                method: "DELETE",
            });

            setSuccess(t("manageEmployees.deactivated", { name: employee.name }));
            await loadEmployees();
            await onEmployeesChanged();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : t("manageEmployees.deactivateError")
            );
        } finally {
            setBusyId(null);
        }
    };

    const handleReactivate = async (employee: Employee) => {
        setBusyId(employee.id);
        setError("");
        setSuccess("");

        try {
            await apiRequest(`/employees/${employee.id}/restore`, {
                method: "PATCH",
            });

            setSuccess(t("manageEmployees.reactivated", { name: employee.name }));
            await loadEmployees();
            await onEmployeesChanged();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : t("manageEmployees.reactivateError")
            );
        } finally {
            setBusyId(null);
        }
    };

    const visibleEmployees = employees.filter((employee) =>
        showInactive ? !employee.isActive : employee.isActive
    );

    return (
        <>
            <button
                type="button"
                onClick={() => {
                    setIsOpen(true);
                    setSuccess("");
                    resetForm();
                }}
                className="rounded-lg  px-4 py-2 text-white bg-orange-500 hover:bg-orange-600 hover:cursor-pointer"
            >
                {t("manageEmployees.button")}
            </button>

            {isOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 mt-[90px]">
                    <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
                        <div className="mb-6 flex items-center justify-between">
                            <h2 className="text-xl font-semibold text-gray-800">
                                {t("manageEmployees.title")}
                            </h2>

                            <button
                                type="button"
                                onClick={() => setIsOpen(false)}
                                className="text-2xl text-gray-500 hover:text-gray-800"
                            >
                                &times;
                            </button>
                        </div>

                        {error && (
                            <div className="mb-4 rounded-lg bg-red-100 p-3 text-sm text-red-700">
                                {error}
                            </div>
                        )}

                        {success && (
                            <div className="mb-4 rounded-lg bg-emerald-100 p-3 text-sm text-emerald-700">
                                {success}
                            </div>
                        )}

                        <form
                            onSubmit={handleSave}
                            className="mb-6 rounded-lg border border-gray-200 bg-gray-50 p-4"
                        >
                            <h3 className="mb-4 font-semibold text-gray-700">
                                {editingId !== null
                                    ? t("manageEmployees.editEmployee")
                                    : t("manageEmployees.addEmployee")}
                            </h3>

                            <div className="grid gap-4 md:grid-cols-3">
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-gray-600">
                                        {t("manageEmployees.employeeName")}
                                    </label>

                                    <input
                                        type="text"
                                        value={name}
                                        onChange={(event) => setName(event.target.value)}
                                        maxLength={100}
                                        placeholder={t("manageEmployees.namePlaceholder")}
                                        className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-600"
                                        required
                                    />
                                </div>

                                <div>
                                    <label className="mb-1 block text-sm font-medium text-gray-600">
                                        {t("manageEmployees.post")}
                                    </label>

                                    <input
                                        type="text"
                                        value={post}
                                        onChange={(event) => setPost(event.target.value)}
                                        maxLength={100}
                                        placeholder={t("manageEmployees.postPlaceholder")}
                                        className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-600"
                                    />
                                </div>

                                <div>
                                    <label className="mb-1 block text-sm font-medium text-gray-600">
                                        {t("manageEmployees.department")}
                                    </label>

                                    <select
                                        value={departmentId}
                                        onChange={(event) =>
                                            setDepartmentId(event.target.value)
                                        }
                                        className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-600"
                                        required
                                    >
                                        <option value="">{t("manageEmployees.selectDepartment")}</option>

                                        {departments.map((department) => (
                                            <option
                                                key={department.id}
                                                value={department.id}
                                            >
                                                {department.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div className="mt-4 flex flex-wrap gap-2">
                                <button
                                    type="submit"
                                    disabled={isLoading}
                                    className="rounded-lg bg-emerald-700 px-4 py-2 text-white hover:bg-emerald-800 disabled:opacity-50"
                                >
                                    {isLoading
                                        ? t("manageEmployees.saving")
                                        : editingId !== null
                                          ? t("manageEmployees.update")
                                          : t("manageEmployees.add")}
                                </button>

                                {editingId !== null && (
                                    <button
                                        type="button"
                                        onClick={resetForm}
                                        className="rounded-lg border border-gray-300 px-4 py-2 text-gray-700 hover:bg-gray-100"
                                    >
                                        {t("manageEmployees.cancel")}
                                    </button>
                                )}
                            </div>
                        </form>

                        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                            <h3 className="font-semibold text-gray-700">
                                {showInactive
                                    ? t("manageEmployees.inactive")
                                    : t("manageEmployees.active")}
                            </h3>

                            <button
                                type="button"
                                onClick={() => {
                                    setShowInactive((current) => !current);
                                    resetForm();
                                    setError("");
                                    setSuccess("");
                                }}
                                className="text-sm font-medium text-emerald-700 hover:underline"
                            >
                                {showInactive
                                    ? t("manageEmployees.viewActive")
                                    : t("manageEmployees.viewInactive")}
                            </button>
                        </div>

                        {isLoading && employees.length === 0 ? (
                            <p className="py-6 text-center text-gray-500">
                                {t("manageEmployees.loading")}
                            </p>
                        ) : visibleEmployees.length === 0 ? (
                            <p className="py-6 text-center text-gray-500">
                                {t("manageEmployees.noneFound")}
                            </p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-150 border-collapse text-sm">
                                    <thead>
                                        <tr className="border-b bg-gray-100 text-left text-gray-600">
                                            <th className="p-3">{t("manageEmployees.employeeName")}</th>
                                            <th className="p-3">{t("manageEmployees.department")}</th>
                                            <th className="p-3">{t("manageEmployees.actions")}</th>
                                        </tr>
                                    </thead>

                                    <tbody>
                                        {visibleEmployees.map((employee) => (
                                            <tr
                                                key={employee.id}
                                                className="border-b border-gray-100"
                                            >
                                                <td className="p-3 font-medium text-gray-800">
                                                    {employee.name}
                                                </td>

                                                <td className="p-3 text-gray-600">
                                                    {employee.department?.name ?? "—"}
                                                </td>

                                                <td className="p-3">
                                                    <div className="flex flex-wrap gap-2">
                                                        {!showInactive && (
                                                            <>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleEdit(employee)}
                                                                    className="rounded-md bg-blue-50 px-3 py-1.5 text-blue-700 hover:bg-blue-100"
                                                                >
                                                                    {t("manageEmployees.edit")}
                                                                </button>

                                                                <button
                                                                    type="button"
                                                                    disabled={busyId === employee.id}
                                                                    onClick={() => handleDeactivate(employee)}
                                                                    className="rounded-md bg-red-50 px-3 py-1.5 text-red-700 hover:bg-red-100 disabled:opacity-50"
                                                                >
                                                                    {t("manageEmployees.deactivate")}
                                                                </button>
                                                            </>
                                                        )}

                                                        {showInactive && (
                                                            <button
                                                                type="button"
                                                                disabled={busyId === employee.id}
                                                                onClick={() => handleReactivate(employee)}
                                                                className="rounded-md bg-emerald-50 px-3 py-1.5 text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                                                            >
                                                                {t("manageEmployees.reactivate")}
                                                            </button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        <div className="mt-6 flex justify-end">
                            <button
                                type="button"
                                onClick={() => setIsOpen(false)}
                                className="rounded-lg border border-gray-300 px-4 py-2 text-gray-700 hover:bg-gray-100"
                            >
                                {t("manageEmployees.close")}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
