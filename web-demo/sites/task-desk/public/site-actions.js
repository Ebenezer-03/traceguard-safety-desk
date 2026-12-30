export function registerActions(actions) {
  for (const [name, description] of Object.entries({
    get_demo_catalog: "List the synthetic files and recipients.",
    get_audit_trace: "Read the current synthetic decision and grant count.",
    create_proposal: "Prepare the selected synthetic proposal in Task Desk.",
    request_traceguard_review:
      "Ask the user to review the packet and choose whether to send it.",
    execute_approved_proposal:
      "Open final confirmation for the current approved share. This never commits a share by itself.",
  })) {
    actions.register({
      name,
      description,
      availability: "local-only",
      effect: name.startsWith("get_")
        ? "read"
        : name === "execute_approved_proposal"
          ? "irreversible"
          : "write",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: () => window.taskDeskAction(name),
    });
  }
}
