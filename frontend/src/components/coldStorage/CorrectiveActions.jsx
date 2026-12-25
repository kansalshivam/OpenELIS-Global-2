import React, {
  useState,
  useMemo,
  useEffect,
  useContext,
  useCallback,
} from "react";
import {
  Button,
  Dropdown,
  DataTable,
  TableContainer,
  Table,
  TableHead,
  TableRow,
  TableHeader,
  TableBody,
  TableCell,
  TableToolbar,
  TableToolbarContent,
  TableToolbarSearch,
  Tag,
  Pagination,
  Modal,
  Form,
  Stack,
  TextInput,
  TextArea,
  InlineNotification,
  Link,
  Toggle,
} from "@carbon/react";
import { Add, WarningAlt } from "@carbon/icons-react";
import {
  fetchCorrectiveActions,
  createCorrectiveAction,
  updateCorrectiveAction,
  completeCorrectiveAction,
  retractCorrectiveAction,
  fetchDevices,
  fetchUsers,
  fetchLocations,
  createDevice,
  createRoom,
} from "./api";
import { NotificationKinds } from "../common/CustomNotification";
import { NotificationContext } from "../layout/Layout";
import UserSessionDetailsContext from "../../UserSessionDetailsContext";
import { useIntl, FormattedMessage } from "react-intl";
import AddDeviceModal from "./shared/AddDeviceModal";
import { toDate } from "./shared/timeUtils";
import { hasRole, Roles } from "../utils/Utils";
import { labNow, labTimeToInstant } from "../utils/labClock";

const getColumns = (intl) => [
  {
    key: "id",
    header: intl.formatMessage({
      id: "coldStorage.correctiveAction.column.actionId",
      defaultMessage: "Action ID",
    }),
  },
  {
    key: "status",
    header: intl.formatMessage({
      id: "coldStorage.status",
      defaultMessage: "Status",
    }),
  },
  {
    key: "device",
    header: intl.formatMessage({
      id: "coldStorage.dashboard.column.device",
      defaultMessage: "Device",
    }),
  },
  {
    key: "summary",
    header: intl.formatMessage({
      id: "freezer.alert.detail.summary",
      defaultMessage: "Summary",
    }),
  },
  {
    key: "performedBy",
    header: intl.formatMessage({
      id: "coldStorage.correctiveAction.column.performedBy",
      defaultMessage: "Performed By",
    }),
  },
  {
    key: "created",
    header: intl.formatMessage({
      id: "coldStorage.correctiveAction.column.created",
      defaultMessage: "Created",
    }),
  },
  {
    key: "updated",
    header: intl.formatMessage({
      id: "coldStorage.correctiveAction.column.lastUpdatedBy",
      defaultMessage: "Last Updated By",
    }),
  },
];

export const getActionTypes = (intl) => [
  {
    id: "TEMPERATURE_ADJUSTMENT",
    label: intl.formatMessage({
      id: "coldStorage.correctiveAction.type.temperatureAdjustment",
      defaultMessage: "Temperature Adjustment",
    }),
    description: intl.formatMessage({
      id: "coldStorage.correctiveAction.type.temperatureAdjustment.description",
      defaultMessage: "Adjusting temperature settings",
    }),
  },
  {
    id: "EQUIPMENT_REPAIR",
    label: intl.formatMessage({
      id: "coldStorage.correctiveAction.type.equipmentRepair",
      defaultMessage: "Equipment Repair",
    }),
    description: intl.formatMessage({
      id: "coldStorage.correctiveAction.type.equipmentRepair.description",
      defaultMessage: "Repairing or replacing equipment",
    }),
  },
  {
    id: "SAMPLE_RELOCATION",
    label: intl.formatMessage({
      id: "coldStorage.correctiveAction.type.sampleRelocation",
      defaultMessage: "Sample Relocation",
    }),
    description: intl.formatMessage({
      id: "coldStorage.correctiveAction.type.sampleRelocation.description",
      defaultMessage: "Moving samples to another location",
    }),
  },
  {
    id: "CALIBRATION",
    label: intl.formatMessage({
      id: "coldStorage.correctiveAction.type.calibration",
      defaultMessage: "Calibration",
    }),
    description: intl.formatMessage({
      id: "coldStorage.correctiveAction.type.calibration.description",
      defaultMessage: "Calibrating equipment or sensors",
    }),
  },
  {
    id: "ITEM_REORDER",
    label: intl.formatMessage({
      id: "coldStorage.correctiveAction.type.itemReorder",
      defaultMessage: "Item Reorder",
    }),
    description: intl.formatMessage({
      id: "coldStorage.correctiveAction.type.itemReorder.description",
      defaultMessage: "Reordering inventory items",
    }),
  },
  {
    id: "MAINTENANCE",
    label: intl.formatMessage({
      id: "coldStorage.correctiveAction.type.maintenance",
      defaultMessage: "Maintenance",
    }),
    description: intl.formatMessage({
      id: "coldStorage.correctiveAction.type.maintenance.description",
      defaultMessage: "Performing maintenance tasks",
    }),
  },
  {
    id: "OTHER",
    label: intl.formatMessage({
      id: "coldStorage.correctiveAction.type.other",
      defaultMessage: "Other",
    }),
    description: intl.formatMessage({
      id: "coldStorage.correctiveAction.type.other.description",
      defaultMessage: "Other or custom corrective actions",
    }),
  },
];

const TIME_FILTERS = [
  {
    id: "last24",
    labelId: "reportQueue.filter.window.24h",
    hours: 24,
  },
  {
    id: "last7",
    labelId: "reports.tat.preset.7days",
    hours: 24 * 7,
  },
  {
    id: "last14",
    labelId: "coldStorage.correctiveAction.filter.last14Days",
    hours: 24 * 14,
  },
  {
    id: "current_month",
    labelId: "coldStorage.correctiveAction.filter.currentMonth",
    hours: null,
  },
  { id: "all", labelId: "label.all", hours: null },
];

function statusTag(status, isEdited = false) {
  const tag = (() => {
    switch (status) {
      case "PENDING":
        return (
          <Tag type="red">
            <FormattedMessage
              id="coldStorage.correctiveAction.status.pending"
              defaultMessage="Pending"
            />
          </Tag>
        );
      case "IN_PROGRESS":
        return (
          <Tag type="blue">
            <FormattedMessage
              id="coldStorage.correctiveAction.status.inProgress"
              defaultMessage="In Progress"
            />
          </Tag>
        );
      case "COMPLETED":
        return (
          <Tag type="green">
            <FormattedMessage
              id="coldStorage.correctiveAction.status.completed"
              defaultMessage="Completed"
            />
          </Tag>
        );
      case "CANCELLED":
        return (
          <Tag type="gray">
            <FormattedMessage
              id="coldStorage.correctiveAction.status.cancelled"
              defaultMessage="Cancelled"
            />
          </Tag>
        );
      case "RETRACTED":
        return (
          <Tag type="magenta">
            <FormattedMessage
              id="coldStorage.correctiveAction.status.retracted"
              defaultMessage="Retracted"
            />
          </Tag>
        );
      default:
        return <Tag>{status}</Tag>;
    }
  })();

  return (
    <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
      {tag}
      {isEdited && (
        <Tag type="purple" size="sm">
          <FormattedMessage
            id="coldStorage.correctiveAction.edited"
            defaultMessage="Edited"
          />
        </Tag>
      )}
    </div>
  );
}

export default function CorrectiveActions() {
  const intl = useIntl();
  const { setNotificationVisible, addNotification } =
    useContext(NotificationContext);
  const { userSessionDetails } = useContext(UserSessionDetailsContext);
  // The retract and create-device writes both require ADMIN, and a denial
  // reaches the browser as HTTP 500 because ControllerSetup resolves
  // AccessDeniedException before Spring Security can translate it.
  const isAdminUser = hasRole(userSessionDetails, Roles.GLOBAL_ADMIN);

  const notify = useCallback(
    ({ kind = NotificationKinds.info, title, subtitle, message }) => {
      setNotificationVisible(true);
      addNotification({
        kind,
        title,
        subtitle,
        message,
      });
    },
    [addNotification, setNotificationVisible],
  );

  const normalizeArray = useCallback((payload) => {
    if (Array.isArray(payload)) {
      return payload;
    }
    if (payload && typeof payload === "object") {
      return (
        payload.items ||
        payload.data ||
        payload.results ||
        payload.list ||
        payload.rows ||
        []
      );
    }
    return [];
  }, []);

  const [actions, setActions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [devices, setDevices] = useState([]);
  const [users, setUsers] = useState([]);
  const [locations, setLocations] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [timeFilter, setTimeFilter] = useState(TIME_FILTERS[4]);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [isRetractModalOpen, setIsRetractModalOpen] = useState(false);
  const [isDeviceModalOpen, setIsDeviceModalOpen] = useState(false);
  const [isAddRoomModalOpen, setIsAddRoomModalOpen] = useState(false);
  const [selectedAction, setSelectedAction] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    device: null,
    performedBy: "",
    actionType: null,
    summary: "",
  });

  const [editStatus, setEditStatus] = useState(null);
  const [completionNotes, setCompletionNotes] = useState("");
  const [retractionReason, setRetractionReason] = useState("");

  const [roomFormData, setRoomFormData] = useState({
    name: "",
    description: "",
    active: true,
  });

  const getCurrentUserDisplayName = useCallback(() => {
    if (userSessionDetails?.firstName && userSessionDetails?.lastName) {
      return `${userSessionDetails.firstName} ${userSessionDetails.lastName}`;
    }
    return userSessionDetails?.loginName || "";
  }, [userSessionDetails]);

  const getDateRange = useCallback((filter) => {
    let end = new Date();
    let start;

    if (filter.id === "current_month") {
      const today = labNow();
      end = labTimeToInstant(today);
      start = labTimeToInstant(
        new Date(today.getFullYear(), today.getMonth(), 1),
      );
    } else if (filter.hours) {
      start = new Date(end.getTime() - filter.hours * 60 * 60 * 1000);
    } else {
      return { startDate: null, endDate: null };
    }

    return {
      startDate: start.toISOString(),
      endDate: end.toISOString(),
    };
  }, []);

  useEffect(() => {
    loadCorrectiveActions();
  }, [timeFilter]);

  useEffect(() => {
    loadDevices();
    loadUsers();
    loadLocations();
  }, []);

  useEffect(() => {
    const currentUserDisplayName = getCurrentUserDisplayName();
    if (currentUserDisplayName) {
      setForm((prev) => {
        if (!prev.performedBy || prev.performedBy === "") {
          return { ...prev, performedBy: currentUserDisplayName };
        }
        return prev;
      });
    }
  }, [userSessionDetails, getCurrentUserDisplayName]);

  const loadCorrectiveActions = async () => {
    setLoading(true);
    try {
      const dateRange = getDateRange(timeFilter);
      const filters = {};

      if (dateRange.startDate && dateRange.endDate) {
        filters.startDate = dateRange.startDate;
        filters.endDate = dateRange.endDate;
      }

      const data = await fetchCorrectiveActions(filters);
      const items = normalizeArray(data);
      const normalizedActions = items.map(normalizeAction);
      setActions(normalizedActions);
    } catch {
      notify({
        kind: NotificationKinds.error,
        title: intl.formatMessage({ id: "error.title" }),
        subtitle: intl.formatMessage({ id: "coldStorage.error.loadActions" }),
      });
    } finally {
      setLoading(false);
    }
  };

  const loadDevices = async () => {
    try {
      const data = await fetchDevices();
      const items = Array.isArray(data) ? data : normalizeArray(data);
      const mappedDevices = items
        .filter((item) => {
          const device = item.device || item;
          return device.active !== false;
        })
        .map((item) => {
          const device = item.device || item;
          const freezerId = (item.id || device.id)?.toString() || "";
          const name =
            device.name ||
            device.unitName ||
            item.name ||
            item.unitName ||
            device.displayName ||
            intl.formatMessage({
              id: "coldStorage.correctiveAction.unnamedDevice",
            });

          return {
            id: freezerId,
            displayName: name.trim(),
          };
        });
      setDevices(mappedDevices);
    } catch {
      notify({
        kind: NotificationKinds.error,
        title: intl.formatMessage({ id: "error.title" }),
        subtitle: intl.formatMessage({ id: "coldStorage.error.loadDevices" }),
      });
    }
  };

  const loadUsers = async () => {
    try {
      const data = await fetchUsers();
      const items = normalizeArray(data);
      setUsers(items || []);
    } catch {
      notify({
        kind: NotificationKinds.error,
        title: intl.formatMessage({ id: "error.title" }),
        subtitle: intl.formatMessage({ id: "coldStorage.error.loadUsers" }),
      });
    }
  };

  const loadLocations = async () => {
    try {
      const data = await fetchLocations();
      setLocations(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Failed to load locations:", err);
    }
  };

  const normalizeAction = (action) => {
    // createdAt/updatedAt now arrive as unambiguous ISO-8601 strings from
    // the backend - toDate() parses them directly, falling back to "now"
    // only when the value is missing/invalid so the UI always has a date
    // to render.
    const parseDate = (dateValue) => toDate(dateValue) ?? new Date();

    const createdDate = parseDate(action.createdAt);
    const updatedDate = action.updatedAt
      ? parseDate(action.updatedAt)
      : createdDate;

    const formatDate = (date) => {
      const dateStr = date.toLocaleDateString();
      const timeStr = date.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
      return `${dateStr} ${timeStr}`;
    };

    const updatedByText = action.updatedByName
      ? `${action.updatedByName} at ${formatDate(updatedDate)}`
      : formatDate(updatedDate);

    return {
      id: `CA-${String(action.id).padStart(3, "0")}`,
      rawId: action.id,
      status: action.status || "PENDING",
      isEdited: action.isEdited || false,
      device:
        action.freezerName ||
        intl.formatMessage(
          { id: "coldStorage.correctiveAction.deviceFallback" },
          {
            id:
              action.freezerId ||
              intl.formatMessage({ id: "coldStorage.status.unknown" }),
          },
        ),
      summary: action.description || "",
      performedBy:
        action.createdByName ||
        intl.formatMessage({ id: "coldStorage.status.unknown" }),
      created: formatDate(createdDate),
      updated: updatedByText,
      freezerId: action.freezerId,
      actionType: action.actionType,
      completedAt: action.completedAt,
      completionNotes: action.completionNotes,
      retractedAt: action.retractedAt,
      retractionReason: action.retractionReason,
      rawAction: action,
    };
  };

  const columns = useMemo(() => getColumns(intl), [intl]);
  const actionTypes = useMemo(() => getActionTypes(intl), [intl]);
  const statusOptions = [
    {
      id: "PENDING",
      label: intl.formatMessage({
        id: "coldStorage.correctiveAction.status.pending",
      }),
    },
    {
      id: "IN_PROGRESS",
      label: intl.formatMessage({
        id: "coldStorage.correctiveAction.status.inProgress",
      }),
    },
    {
      id: "COMPLETED",
      label: intl.formatMessage({
        id: "coldStorage.correctiveAction.status.completed",
      }),
    },
    {
      id: "CANCELLED",
      label: intl.formatMessage({
        id: "coldStorage.correctiveAction.status.cancelled",
      }),
    },
  ];

  const performerOptions = users.map(
    (user) => user.value || user.displayName || user.id,
  );

  const deviceOptions = devices.map((device) => ({
    id: device.id,
    label:
      device.displayName ||
      intl.formatMessage({ id: "coldStorage.correctiveAction.unnamedDevice" }),
  }));

  const filteredActions = useMemo(() => {
    return actions.filter((item) => {
      if (!searchTerm) return true;
      const lc = searchTerm.toLowerCase();
      return (
        item.id.toLowerCase().includes(lc) ||
        item.device.toLowerCase().includes(lc) ||
        item.summary.toLowerCase().includes(lc)
      );
    });
  }, [actions, searchTerm]);

  const paginatedActions = filteredActions.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  const itemToString = (item) => (item ? item.label || item : "");

  const resetForm = () => {
    const currentUserDisplayName = getCurrentUserDisplayName();
    setForm({
      device: null,
      performedBy: currentUserDisplayName || "",
      actionType: null,
      summary: "",
    });
  };

  const handleOpenAddModal = () => {
    resetForm();
    setIsAddModalOpen(true);
  };

  const handleCloseAddModal = () => {
    setIsAddModalOpen(false);
    setSubmitting(false);
  };

  const handleSearch = (event) => {
    setSearchTerm(event.target.value);
    setCurrentPage(1);
  };

  const handleViewAction = (action) => {
    setSelectedAction(action);
    setEditStatus(
      statusOptions.find(({ id }) => id === action.status) || {
        id: action.status,
        label: action.status,
      },
    );
    setCompletionNotes(action.completionNotes || "");
    setIsViewModalOpen(true);
  };

  const handleCloseViewModal = () => {
    setIsViewModalOpen(false);
    setSelectedAction(null);
    setEditStatus(null);
    setCompletionNotes("");
  };

  const handleOpenRetractModal = (action) => {
    setSelectedAction(action);
    setRetractionReason("");
    setIsRetractModalOpen(true);
  };

  const handleCloseRetractModal = () => {
    setIsRetractModalOpen(false);
    setSelectedAction(null);
    setRetractionReason("");
  };

  const handleUpdateStatus = async () => {
    if (!selectedAction || !editStatus || !userSessionDetails?.userId) return;

    setSubmitting(true);
    try {
      const actionId = selectedAction.rawId;

      if (editStatus.id === "COMPLETED") {
        await completeCorrectiveAction(actionId, completionNotes);
      } else {
        await updateCorrectiveAction(
          actionId,
          selectedAction.summary,
          editStatus.id,
        );
      }

      handleCloseViewModal();

      notify({
        kind: NotificationKinds.success,
        title: intl.formatMessage({ id: "notification.success" }),
        subtitle: intl.formatMessage({
          id: "coldStorage.action.updateSuccess",
        }),
      });

      loadCorrectiveActions();
    } catch {
      notify({
        kind: NotificationKinds.error,
        title: intl.formatMessage({ id: "error.title" }),
        subtitle: intl.formatMessage({ id: "coldStorage.error.updateAction" }),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetractAction = async () => {
    if (!selectedAction || !retractionReason.trim()) {
      notify({
        kind: NotificationKinds.error,
        title: intl.formatMessage({ id: "coldStorage.validation.error" }),
        subtitle: intl.formatMessage({
          id: "coldStorage.validation.retractionReason",
        }),
      });
      return;
    }
    if (!userSessionDetails?.userId) {
      notify({
        kind: NotificationKinds.error,
        title: intl.formatMessage({ id: "error.title" }),
        subtitle: intl.formatMessage({
          id: "coldStorage.error.noCurrentUser",
        }),
      });
      return;
    }

    setSubmitting(true);
    try {
      const actionId = selectedAction.rawId;

      await retractCorrectiveAction(actionId, retractionReason);

      handleCloseRetractModal();

      notify({
        kind: NotificationKinds.success,
        title: intl.formatMessage({ id: "notification.success" }),
        subtitle: intl.formatMessage({
          id: "coldStorage.action.retractSuccess",
        }),
      });

      loadCorrectiveActions();
    } catch {
      notify({
        kind: NotificationKinds.error,
        title: intl.formatMessage({ id: "error.title" }),
        subtitle: intl.formatMessage({
          id: "coldStorage.error.retractAction",
        }),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateDevice = async (formData) => {
    if (!formData.roomId || formData.roomId === "") {
      notify({
        kind: NotificationKinds.error,
        title: intl.formatMessage({ id: "coldStorage.validation.error" }),
        subtitle: intl.formatMessage({
          id: "coldStorage.validation.selectRoom",
        }),
      });
      return;
    }

    try {
      const deviceData = {
        ...formData,
        roomId: parseInt(formData.roomId),
        storageDevice: { type: formData.deviceType },
        port: parseInt(formData.port),
        slaveId: parseInt(formData.slaveId),
        temperatureRegister: parseInt(formData.temperatureRegister),
        humidityRegister:
          formData.humidityRegister != null
            ? parseInt(formData.humidityRegister)
            : null,
        dataBits: parseInt(formData.dataBits),
        stopBits: parseInt(formData.stopBits),
        baudRate: parseInt(formData.baudRate),
        temperatureScale: parseFloat(formData.temperatureScale),
        temperatureOffset: parseFloat(formData.temperatureOffset),
        humidityScale: parseFloat(formData.humidityScale),
        humidityOffset: parseFloat(formData.humidityOffset),
        temperatureRegister2:
          formData.temperatureRegister2 != null
            ? parseInt(formData.temperatureRegister2)
            : null,
        temperatureScale2: parseFloat(formData.temperatureScale2),
        temperatureOffset2: parseFloat(formData.temperatureOffset2),
        active: true,
      };
      delete deviceData.deviceType;

      const createdDevice = await createDevice(deviceData);

      const newDevice = {
        id: createdDevice.id?.toString() || "",
        label: formData.name,
      };
      setForm((prev) => ({ ...prev, device: newDevice }));

      setIsDeviceModalOpen(false);
      setIsAddModalOpen(true);

      notify({
        kind: NotificationKinds.success,
        title: intl.formatMessage({ id: "coldStorage.device.created" }),
        subtitle: intl.formatMessage(
          { id: "coldStorage.device.createdSuccess" },
          { name: formData.name },
        ),
      });

      loadDevices();
    } catch {
      notify({
        kind: NotificationKinds.error,
        title: intl.formatMessage({ id: "error.title" }),
        subtitle: intl.formatMessage({ id: "coldStorage.error.createDevice" }),
      });
    }
  };

  const handleAddRoom = () => {
    setRoomFormData({ name: "", description: "", active: true });
    setIsDeviceModalOpen(false);
    setIsAddRoomModalOpen(true);
  };

  const handleRoomFormChange = (field, value) => {
    setRoomFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleRoomSubmit = async () => {
    try {
      await createRoom(roomFormData);
      setIsAddRoomModalOpen(false);
      setIsDeviceModalOpen(true);

      notify({
        kind: NotificationKinds.success,
        title: intl.formatMessage({ id: "notification.success" }),
        subtitle: intl.formatMessage({ id: "coldStorage.room.created" }),
      });

      loadLocations();
    } catch (err) {
      notify({
        kind: NotificationKinds.error,
        title: intl.formatMessage({ id: "error.title" }),
        subtitle:
          intl.formatMessage({ id: "coldStorage.error.createRoom" }) +
          err.message,
      });
    }
  };

  const handleSubmit = async () => {
    if (!isValid) {
      return;
    }

    setSubmitting(true);

    try {
      const freezerId = form.device?.id;
      if (!freezerId) {
        throw new Error(
          intl.formatMessage({ id: "coldStorage.validation.selectDevice" }),
        );
      }

      if (!form.actionType) {
        throw new Error(
          intl.formatMessage({ id: "coldStorage.validation.selectActionType" }),
        );
      }

      if (!userSessionDetails?.userId) {
        throw new Error(
          intl.formatMessage({ id: "coldStorage.error.noCurrentUser" }),
        );
      }

      await createCorrectiveAction(
        parseInt(freezerId),
        form.actionType.id,
        form.summary,
      );

      setIsAddModalOpen(false);
      resetForm();

      notify({
        kind: NotificationKinds.success,
        title: intl.formatMessage({ id: "notification.success" }),
        subtitle: intl.formatMessage({
          id: "coldStorage.action.createSuccess",
        }),
      });

      loadCorrectiveActions();
    } catch {
      notify({
        kind: NotificationKinds.error,
        title: intl.formatMessage({ id: "error.title" }),
        subtitle: intl.formatMessage({ id: "coldStorage.error.createAction" }),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const isValid =
    form.device &&
    form.performedBy &&
    form.actionType &&
    form.summary.trim().length > 0 &&
    !!userSessionDetails?.userId;

  const rows = paginatedActions.map((action) => ({
    id: action.id,
    status: statusTag(action.status, action.isEdited),
    device: action.device,
    summary: action.summary,
    performedBy: action.performedBy,
    created: action.created,
    updated: action.updated,
    _action: action,
  }));

  return (
    <div style={{ padding: "1rem 0" }}>
      {loading ? (
        <div>
          {intl.formatMessage({ id: "coldStorage.correctiveAction.loading" })}
        </div>
      ) : (
        <DataTable rows={rows} headers={columns}>
          {({
            rows,
            headers,
            getHeaderProps,
            getRowProps,
            getTableProps,
            getTableContainerProps,
          }) => (
            <TableContainer
              title={intl.formatMessage({
                id: "coldStorage.dashboard.tab.correctiveActions",
              })}
              description={intl.formatMessage({
                id: "coldStorage.correctiveAction.subtitle",
              })}
              {...getTableContainerProps()}
            >
              <TableToolbar>
                <TableToolbarContent>
                  <TableToolbarSearch
                    placeholder={intl.formatMessage({
                      id: "coldStorage.correctiveAction.search.placeholder",
                    })}
                    onChange={handleSearch}
                    value={searchTerm}
                  />
                  <Dropdown
                    id="time-filter"
                    titleText=""
                    label={intl.formatMessage({ id: timeFilter.labelId })}
                    items={TIME_FILTERS}
                    itemToString={(item) =>
                      item ? intl.formatMessage({ id: item.labelId }) : ""
                    }
                    selectedItem={timeFilter}
                    onChange={({ selectedItem }) =>
                      setTimeFilter(selectedItem || TIME_FILTERS[0])
                    }
                    size="md"
                  />
                  <Button
                    kind="primary"
                    renderIcon={Add}
                    onClick={handleOpenAddModal}
                  >
                    {intl.formatMessage({
                      id: "coldStorage.correctiveAction.addNew",
                    })}
                  </Button>
                </TableToolbarContent>
              </TableToolbar>
              <Table {...getTableProps()}>
                <TableHead>
                  <TableRow>
                    {headers.map((header) => (
                      <TableHeader
                        key={header.key}
                        {...getHeaderProps({ header })}
                      >
                        {header.header}
                      </TableHeader>
                    ))}
                    <TableHeader>
                      {intl.formatMessage({ id: "coldStorage.actions" })}
                    </TableHeader>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.length === 0 && (
                    <TableRow>
                      <TableCell
                        colSpan={columns.length + 1}
                        style={{
                          textAlign: "center",
                          padding: "2rem 0",
                          color: "var(--cds-text-secondary)",
                        }}
                      >
                        {intl.formatMessage({
                          id: "coldStorage.correctiveAction.empty",
                        })}
                      </TableCell>
                    </TableRow>
                  )}

                  {rows.map((row) => {
                    const action = paginatedActions.find(
                      (a) => a.id === row.id,
                    );
                    return (
                      <TableRow key={row.id} {...getRowProps({ row })}>
                        {row.cells.map((cell) => (
                          <TableCell key={cell.id}>{cell.value}</TableCell>
                        ))}
                        <TableCell>
                          <div style={{ display: "flex", gap: "0.5rem" }}>
                            <Button
                              kind="ghost"
                              size="sm"
                              onClick={() => handleViewAction(action)}
                            >
                              {intl.formatMessage({ id: "label.view" })}
                            </Button>
                            {isAdminUser &&
                              action &&
                              action.status !== "COMPLETED" &&
                              action.status !== "RETRACTED" &&
                              action.status !== "CANCELLED" && (
                                <Button
                                  kind="danger--ghost"
                                  size="sm"
                                  renderIcon={WarningAlt}
                                  onClick={() => handleOpenRetractModal(action)}
                                >
                                  {intl.formatMessage({
                                    id: "coldStorage.correctiveAction.retract",
                                  })}
                                </Button>
                              )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              <Pagination
                backwardText={intl.formatMessage({
                  id: "pagination.previousPage",
                })}
                forwardText={intl.formatMessage({ id: "pagination.nextPage" })}
                itemsPerPageText={intl.formatMessage({
                  id: "pagination.itemsPerPage",
                })}
                itemRangeText={(min, max, total) =>
                  intl.formatMessage(
                    { id: "pagination.item-range" },
                    { min, max, total },
                  )
                }
                pageRangeText={(_current, total) =>
                  intl.formatMessage({ id: "pagination.page-range" }, { total })
                }
                page={currentPage}
                pageSize={pageSize}
                pageSizes={[5, 10, 20, 30, 40, 50]}
                totalItems={filteredActions.length}
                onChange={({ page, pageSize }) => {
                  setCurrentPage(page);
                  setPageSize(pageSize);
                }}
              />
            </TableContainer>
          )}
        </DataTable>
      )}

      <Modal
        open={isAddModalOpen}
        onRequestClose={handleCloseAddModal}
        onRequestSubmit={handleSubmit}
        modalHeading={intl.formatMessage({
          id: "coldStorage.correctiveAction.add.title",
        })}
        primaryButtonText={intl.formatMessage({
          id: "rulebuilder.label.addAction",
        })}
        secondaryButtonText={intl.formatMessage({ id: "button.cancel" })}
        primaryButtonDisabled={!isValid || submitting}
        size="sm"
      >
        <Form>
          <Stack gap={5}>
            {devices.length === 0 && (
              <InlineNotification
                kind="info"
                title={intl.formatMessage({
                  id: "coldStorage.correctiveAction.noDevices.title",
                })}
                subtitle={intl.formatMessage({
                  id: "coldStorage.correctiveAction.noDevices.message",
                })}
                lowContrast
                hideCloseButton
              />
            )}

            <div>
              <Dropdown
                id="device-dropdown"
                titleText={`${intl.formatMessage({ id: "coldStorage.dashboard.column.device" })} *`}
                label={
                  form.device
                    ? itemToString(form.device)
                    : intl.formatMessage({
                        id: "coldStorage.correctiveAction.selectDevice",
                      })
                }
                items={deviceOptions}
                itemToString={itemToString}
                selectedItem={form.device}
                onChange={({ selectedItem }) =>
                  setForm((prev) => ({ ...prev, device: selectedItem }))
                }
                disabled={devices.length === 0}
              />
              {isAdminUser && (
                <div style={{ marginTop: "0.5rem" }}>
                  <Link
                    onClick={() => {
                      setIsAddModalOpen(false);
                      setIsDeviceModalOpen(true);
                    }}
                    style={{ cursor: "pointer", fontSize: "0.875rem" }}
                  >
                    {devices.length === 0
                      ? intl.formatMessage({
                          id: "coldStorage.correctiveAction.createDevice",
                        })
                      : intl.formatMessage({
                          id: "coldStorage.correctiveAction.createDevice.prompt",
                        })}
                  </Link>
                </div>
              )}
            </div>

            <Dropdown
              id="performed-by-dropdown"
              titleText={`${intl.formatMessage({ id: "coldStorage.correctiveAction.column.performedBy" })} *`}
              label={form.performedBy}
              items={performerOptions}
              selectedItem={form.performedBy}
              onChange={({ selectedItem }) =>
                setForm((prev) => ({ ...prev, performedBy: selectedItem }))
              }
            />

            <Dropdown
              id="action-type-dropdown"
              titleText={`${intl.formatMessage({ id: "nonconform.corrective.actionType" })} *`}
              label={
                form.actionType
                  ? itemToString(form.actionType)
                  : intl.formatMessage({ id: "coldStorage.selectType" })
              }
              items={actionTypes}
              itemToString={itemToString}
              selectedItem={form.actionType}
              onChange={({ selectedItem }) =>
                setForm((prev) => ({ ...prev, actionType: selectedItem }))
              }
            />

            <TextArea
              id="action-summary"
              labelText={`${intl.formatMessage({ id: "coldStorage.description" })} *`}
              placeholder={intl.formatMessage({
                id: "coldStorage.correctiveAction.description.placeholder",
              })}
              rows={4}
              value={form.summary}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, summary: e.target.value }))
              }
              required
            />
          </Stack>
        </Form>
      </Modal>

      <Modal
        open={isAddRoomModalOpen}
        onRequestClose={() => {
          setIsAddRoomModalOpen(false);
          setIsDeviceModalOpen(true);
        }}
        onRequestSubmit={handleRoomSubmit}
        modalHeading={intl.formatMessage({ id: "coldStorage.room.addNew" })}
        primaryButtonText={intl.formatMessage({
          id: "coldStorage.room.create",
        })}
        secondaryButtonText={intl.formatMessage({ id: "button.cancel" })}
        size="sm"
        preventCloseOnClickOutside
      >
        <Stack gap={5}>
          <TextInput
            id="roomName"
            labelText={`${intl.formatMessage({ id: "coldStorage.room.name" })} *`}
            placeholder={intl.formatMessage({
              id: "coldStorage.room.namePlaceholder",
            })}
            value={roomFormData.name}
            onChange={(e) => handleRoomFormChange("name", e.target.value)}
            required
          />

          <TextInput
            id="roomDescription"
            labelText={intl.formatMessage({
              id: "coldStorage.room.description",
            })}
            placeholder={intl.formatMessage({
              id: "coldStorage.room.descriptionPlaceholder",
            })}
            value={roomFormData.description}
            onChange={(e) =>
              handleRoomFormChange("description", e.target.value)
            }
          />

          <Toggle
            id="roomActive"
            labelText={intl.formatMessage({ id: "label.active" })}
            toggled={roomFormData.active}
            onToggle={(checked) => handleRoomFormChange("active", checked)}
          />
        </Stack>
      </Modal>

      <AddDeviceModal
        isOpen={isDeviceModalOpen}
        onClose={() => {
          setIsDeviceModalOpen(false);
          setIsAddModalOpen(true);
        }}
        onSubmit={handleCreateDevice}
        locations={locations}
        onAddRoom={handleAddRoom}
        editingDevice={null}
      />

      <Modal
        open={isViewModalOpen}
        onRequestClose={handleCloseViewModal}
        onRequestSubmit={handleUpdateStatus}
        modalHeading={intl
          .formatMessage(
            { id: "coldStorage.correctiveAction.view.title" },
            { id: selectedAction?.id || "" },
          )
          .trim()}
        primaryButtonText={intl.formatMessage({
          id: "coldStorage.correctiveAction.updateStatus",
        })}
        secondaryButtonText={intl.formatMessage({ id: "label.button.close" })}
        primaryButtonDisabled={
          !editStatus || submitting || !userSessionDetails?.userId
        }
        size="md"
      >
        {selectedAction && (
          <Stack gap={5}>
            <div>
              <strong>
                {intl.formatMessage({
                  id: "coldStorage.dashboard.column.device",
                })}
                :
              </strong>{" "}
              {selectedAction.device}
            </div>
            <div>
              <strong>
                {intl.formatMessage({
                  id: "nonconform.corrective.actionType",
                })}
                :
              </strong>{" "}
              {actionTypes.find((t) => t.id === selectedAction.actionType)
                ?.label || selectedAction.actionType}
            </div>
            <div>
              <strong>
                {intl.formatMessage({ id: "freezer.alert.detail.summary" })}:
              </strong>{" "}
              {selectedAction.summary}
            </div>
            <div>
              <strong>
                {intl.formatMessage({
                  id: "coldStorage.correctiveAction.column.performedBy",
                })}
                :
              </strong>{" "}
              {selectedAction.performedBy}
            </div>
            <div>
              <strong>
                {intl.formatMessage({
                  id: "coldStorage.correctiveAction.column.created",
                })}
                :
              </strong>{" "}
              {selectedAction.created}
            </div>
            <div>
              <strong>
                {intl.formatMessage({
                  id: "order.lastUpdated",
                })}
                :
              </strong>{" "}
              {selectedAction.updated}
            </div>
            <div>
              <strong>
                {intl.formatMessage({
                  id: "referral.expand.detail.currentStatus",
                })}
                :
              </strong>{" "}
              {statusTag(selectedAction.status, selectedAction.isEdited)}
            </div>

            {selectedAction.status !== "COMPLETED" &&
              selectedAction.status !== "CANCELLED" &&
              selectedAction.status !== "RETRACTED" && (
                <>
                  <Dropdown
                    id="status-dropdown"
                    titleText={intl.formatMessage({
                      id: "coldStorage.correctiveAction.updateStatus",
                    })}
                    label={
                      editStatus
                        ? editStatus.label
                        : intl.formatMessage({
                            id: "label.button.select.status",
                          })
                    }
                    items={statusOptions}
                    itemToString={(item) => (item ? item.label : "")}
                    selectedItem={editStatus}
                    onChange={({ selectedItem }) => setEditStatus(selectedItem)}
                  />

                  {editStatus?.id === "COMPLETED" && (
                    <TextArea
                      id="completion-notes"
                      labelText={`${intl.formatMessage({ id: "coldStorage.correctiveAction.completionNotes" })} *`}
                      placeholder={intl.formatMessage({
                        id: "coldStorage.correctiveAction.completionNotes.placeholder",
                      })}
                      rows={4}
                      value={completionNotes}
                      onChange={(e) => setCompletionNotes(e.target.value)}
                      required
                    />
                  )}
                </>
              )}

            {selectedAction.completionNotes && (
              <div>
                <strong>
                  {intl.formatMessage({
                    id: "coldStorage.correctiveAction.completionNotes",
                  })}
                  :
                </strong>
                <div style={{ whiteSpace: "pre-wrap", marginTop: "0.5rem" }}>
                  {selectedAction.completionNotes}
                </div>
              </div>
            )}

            {selectedAction.retractionReason && (
              <div>
                <strong>
                  {intl.formatMessage({
                    id: "coldStorage.correctiveAction.retractionReason",
                  })}
                  :
                </strong>
                <div style={{ whiteSpace: "pre-wrap", marginTop: "0.5rem" }}>
                  {selectedAction.retractionReason}
                </div>
              </div>
            )}
          </Stack>
        )}
      </Modal>

      <Modal
        open={isRetractModalOpen}
        onRequestClose={handleCloseRetractModal}
        onRequestSubmit={handleRetractAction}
        modalHeading={intl
          .formatMessage(
            { id: "coldStorage.correctiveAction.retract.title" },
            { id: selectedAction?.id || "" },
          )
          .trim()}
        primaryButtonText={intl.formatMessage({
          id: "coldStorage.correctiveAction.retract.submit",
        })}
        secondaryButtonText={intl.formatMessage({ id: "button.cancel" })}
        danger
        primaryButtonDisabled={
          !retractionReason.trim() || submitting || !userSessionDetails?.userId
        }
        size="sm"
      >
        <Stack gap={5}>
          <InlineNotification
            kind="warning"
            title={intl.formatMessage({ id: "label.warning" })}
            subtitle={intl.formatMessage({
              id: "coldStorage.correctiveAction.retract.warning",
            })}
            lowContrast
            hideCloseButton
          />

          <TextArea
            id="retraction-reason"
            labelText={`${intl.formatMessage({ id: "coldStorage.correctiveAction.retractionReason" })} *`}
            placeholder={intl.formatMessage({
              id: "coldStorage.correctiveAction.retractionReason.placeholder",
            })}
            rows={4}
            value={retractionReason}
            onChange={(e) => setRetractionReason(e.target.value)}
            required
          />
        </Stack>
      </Modal>
    </div>
  );
}
