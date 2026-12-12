
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { apiRequest, type Department } from "../services/api";

interface ManageDepartmentsProps {
    departments: Department[];
    onDepartmentsChanged: () => Promise<void>;
}

export default function ManageDepartments({
    departments,
    onDepartmentsChanged,
}: ManageDepartmentsProps) {
    const { t } = useTranslation();
    const [isOpen, setIsOpen] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [editingName, setEditingName] = useState("");
    const [busyId, setBusyId] = useState<number | null>(null);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const startEditing = (department: Department) => {
        setEditingId(department.id);
        setEditingName(department.name);
        setError("");
        setSuccess("");
    };

    const cancelEditing = () => {
        setEditingId(null);
        setEditingName("");
        setError("");
    };

    const handleUpdate = async (id: number) => {
        const name = editingName.trim();

        if (!name) {
            setError(t("manageDepartments.nameRequired"));
            return;
        }

        setBusyId(id);
        setError("");
        setSuccess("");

        try {
            await apiRequest(`/departments/${id}`, {
                method: "PATCH",
                body: JSON.stringify({ name }),
            });

            await onDepartmentsChanged();

            setEditingId(null);
            setEditingName("");
            setSuccess(t("manageDepartments.updated"));
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : t("manageDepartments.updateError")
            );
        } finally {
            setBusyId(null);
        }
    };

    const handleDelete = async (department: Department) => {
        const confirmed = window.confirm(
            t("manageDepartments.confirmDelete", { name: department.name })
        );

        if (!confirmed) return;

        setBusyId(department.id);
        setError("");
        setSuccess("");

        try {
            await apiRequest(`/departments/${department.id}`, {
                method: "DELETE",
            });

            await onDepartmentsChanged();

            if (editingId === department.id) {
                cancelEditing();
            }

            setSuccess(t("manageDepartments.deleted"));
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : t("manageDepartments.deleteError")
            );
        } finally {
            setBusyId(null);
        }
    };

    return (
        <>
            <button
                type="button"
                onClick={() => {
                    setIsOpen(true);
                    setError("");
                    setSuccess("");
                }}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-emerald-700 text-white  hover:bg-emerald-900 hover:cursor-pointer"
            >
                {t("manageDepartments.manageButton")}
            </button>

            {isOpen && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 mt-[90px]"
                    onMouseDown={(event) => { 
                        if (event.target === event.currentTarget && busyId === null) {
                            setIsOpen(false);
                            cancelEditing();
                        }
                    }}
                >
                    <div className="w-full max-w-xl max-h-[85vh] overflow-y-auto rounded-xl bg-white shadow-xl">
                        <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
                            <h2 className="text-lg font-semibold text-gray-800">
                                {t("manageDepartments.manageButton")}
                            </h2>

                            <button
                                type="button"
                                onClick={() => {
                                    setIsOpen(false);
                                    cancelEditing();
                                }}
                                disabled={busyId !== null}
                                className="text-2xl text-gray-400 hover:text-gray-700 disabled:opacity-50"
                                aria-label={t("manageDepartments.close")}
                            >
                                ×
                            </button>
                        </div>

                        <div className="space-y-4 p-6">
                            {error && (
                                <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                                    {error}
                                </p>
                            )}

                            {success && (
                                <p className="rounded-lg bg-green-50 p-3 text-sm text-green-700">
                                    {success}
                                </p>
                            )}

                            {departments.length === 0 ? (
                                <p className="text-sm text-gray-500">
                                    {t("manageDepartmentsList.noDepartments")}
                                </p>
                            ) : (
                                <div className="divide-y divide-gray-200">
                                    {departments.map((department) => (
                                        <div
                                            key={department.id}
                                            className="flex flex-wrap items-center justify-between gap-3 py-3"
                                        >
                                            {editingId === department.id ? (
                                                <div className="flex min-w-0 flex-1 flex-wrap gap-2">
                                                    <input
                                                        type="text"
                                                        value={editingName}
                                                        onChange={(event) =>
                                                            setEditingName(event.target.value)
                                                        }
                                                        maxLength={100}
                                                        disabled={busyId !== null}
                                                        className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-400"
                                                        autoFocus
                                                    />

                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            handleUpdate(department.id)
                                                        }
                                                        disabled={
                                                            busyId !== null ||
                                                            !editingName.trim()
                                                        }
                                                        className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:bg-gray-400"
                                                    >
                                                        {busyId === department.id
                                                            ? t("manageDepartments.savingChanges")
                                                            : t("common.save")}
                                                    </button>

                                                    <button
                                                        type="button"
                                                        onClick={cancelEditing}
                                                        disabled={busyId !== null}
                                                        className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
                                                    >
                                                        {t("manageDepartments.cancel")}
                                                    </button>
                                                </div>
                                            ) : (
                                                <>
                                                    <span className="font-medium text-gray-800">
                                                        {department.name}
                                                    </span>

                                                    <div className="flex gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                startEditing(department)
                                                            }
                                                            disabled={busyId !== null}
                                                            className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                                                        >
                                                            {t("common.edit")}
                                                        </button>

                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                handleDelete(department)
                                                            }
                                                            disabled={busyId !== null}
                                                            className="rounded-lg border border-red-200 px-3 py-2 text-sm text-red-600 hover:bg-red-50 disabled:opacity-50"
                                                        >
                                                            {busyId === department.id
                                                                ? t("manageDepartments.deleting")
                                                                : t("common.delete")}
                                                        </button>
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
