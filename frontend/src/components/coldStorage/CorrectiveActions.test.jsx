import React from "react";
import { vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { waitFor } from "@testing-library/dom";
import "@testing-library/jest-dom";
import { IntlProvider } from "react-intl";
import messages from "../../languages/en.json";
import { NotificationContext } from "../layout/contexts";
import UserSessionDetailsContext from "../../UserSessionDetailsContext";
import CorrectiveActions from "./CorrectiveActions";
import { fetchCorrectiveActions } from "./api";
import { loadLabClock, resetLabClock } from "../utils/labClock";
import { getFromOpenElisServer } from "../utils/Utils";

vi.mock("../utils/Utils", async (importOriginal) => ({
  ...(await importOriginal()),
  getFromOpenElisServer: vi.fn(),
}));

vi.mock("./api", () => ({
  fetchCorrectiveActions: vi.fn(() => Promise.resolve([])),
  createCorrectiveAction: vi.fn(),
  updateCorrectiveAction: vi.fn(),
  completeCorrectiveAction: vi.fn(),
  retractCorrectiveAction: vi.fn(),
  fetchDevices: vi.fn(() =>
    Promise.resolve([{ id: 1, name: "Freezer A", active: true }]),
  ),
  fetchUsers: vi.fn(() => Promise.resolve([])),
  fetchLocations: vi.fn(() => Promise.resolve([])),
  createDevice: vi.fn(),
  createRoom: vi.fn(),
}));

const renderFor = (roles) =>
  render(
    <IntlProvider locale="en" messages={messages}>
      <UserSessionDetailsContext.Provider
        value={{ userSessionDetails: { roles, userId: "1" } }}
      >
        <NotificationContext.Provider
          value={{
            notificationVisible: false,
            setNotificationVisible: vi.fn(),
            addNotification: vi.fn(),
          }}
        >
          <CorrectiveActions />
        </NotificationContext.Provider>
      </UserSessionDetailsContext.Provider>
    </IntlProvider>,
  );

const openLogModal = async () => {
  fireEvent.click(
    await screen.findByRole("button", { name: "Add New Action" }),
  );
};

const CREATE_DEVICE_LINK = "Don't see your device? Create a new one";

/**
 * POST /rest/coldstorage/devices requires ADMIN, so the create-device link
 * inside the Log Corrective Action modal must not be offered to Reception -
 * the role the /FreezerMonitoring route is built around.
 */
describe("CorrectiveActions create-device link by role", () => {
  it("hides the create-device link from a non-admin", async () => {
    renderFor(["Reception"]);
    await openLogModal();

    expect(screen.queryByText(CREATE_DEVICE_LINK)).not.toBeInTheDocument();
  });

  it("shows the create-device link to a global administrator", async () => {
    renderFor(["Global Administrator"]);
    await openLogModal();

    expect(await screen.findByText(CREATE_DEVICE_LINK)).toBeInTheDocument();
  });
});

it("current month ends at the server clock even when the browser clock is wrong", async () => {
  const clock = vi
    .spyOn(Date, "now")
    .mockReturnValue(Date.parse("2031-03-05T20:00:00Z"));
  getFromOpenElisServer.mockImplementation((url, cb) =>
    cb({ date: "2031-03-06", time: "10:00", timezone: "Pacific/Kiritimati" }),
  );
  try {
    await loadLabClock();
    renderFor(["Reception"]);
    await waitFor(() =>
      expect(document.querySelector("#time-filter button")).not.toBeNull(),
    );
    fireEvent.click(document.querySelector("#time-filter button"));
    fireEvent.click(
      await screen.findByRole("option", { name: "Current Month" }),
    );
    await waitFor(() =>
      expect(fetchCorrectiveActions).toHaveBeenLastCalledWith({
        startDate: "2031-02-28T10:00:00.000Z",
        endDate: expect.stringMatching(/^2031-03-05T20:00:/),
      }),
    );
  } finally {
    resetLabClock();
    clock.mockRestore();
  }
});

describe("CorrectiveActions in another language", () => {
  // Every message is marked, so text without the mark never went through React Intl.
  const marked = Object.fromEntries(
    Object.entries(messages).map(([key, text]) => [key, `~${text}`]),
  );

  // Carbon's own defaults, and values that are the same in every language.
  const notOurs =
    /^(Close|Filter table|Focus sentinel|On|Open menu|Page of 1 page|danger|warning icon|Modbus (TCP|RTU)|CA-007|\d.*(AM|PM)|192\.168\.1\.100 or modbus-simulator)$/;

  const unmarkedTexts = () => {
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
    );
    const texts = [];
    while (walker.nextNode()) {
      const text = walker.currentNode.textContent.trim();
      if (
        /[A-Za-z]{2}/.test(text) &&
        !walker.currentNode.parentElement.closest("style, script")
      ) {
        texts.push(text);
      }
    }
    document
      .querySelectorAll("[placeholder]")
      .forEach(({ placeholder }) => texts.push(placeholder));
    return texts.filter((text) => !text.includes("~") && !notOurs.test(text));
  };

  test("translates the table, the add form and the retract form", async () => {
    fetchCorrectiveActions.mockResolvedValue([
      {
        id: 7,
        actionType: "OTHER",
        status: "PENDING",
        createdAt: "2026-12-20T10:00:00Z",
      },
    ]);
    render(
      <IntlProvider locale="en" messages={marked}>
        <UserSessionDetailsContext.Provider
          value={{
            userSessionDetails: {
              roles: ["Global Administrator"],
              userId: "1",
            },
          }}
        >
          <NotificationContext.Provider
            value={{
              notificationVisible: false,
              setNotificationVisible: vi.fn(),
              addNotification: vi.fn(),
            }}
          >
            <CorrectiveActions />
          </NotificationContext.Provider>
        </UserSessionDetailsContext.Provider>
      </IntlProvider>,
    );

    fireEvent.click(await screen.findByRole("button", { name: "~View" }));

    expect(screen.getByText("~Add New Action")).toBeInTheDocument();
    expect(
      screen.getByText(
        "~Retracting an action marks it as invalid. This action cannot be undone.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("~Corrective Action CA-007")).toBeInTheDocument();
    expect(unmarkedTexts()).toEqual([]);
  });
});
