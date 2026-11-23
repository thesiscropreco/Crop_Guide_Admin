export const getAdminInfo = (defaults) => {
  const savedInfo = localStorage.getItem("adminInfo");
  const adminInfo = savedInfo ? JSON.parse(savedInfo) : defaults;
  const fullName = `${adminInfo.name || ""} ${adminInfo.lastName || ""}`
    .replace(/\s+/g, " ")
    .trim();

  if (fullName.startsWith("Don Andrei F.")) {
    const updatedInfo = { ...adminInfo, name: "Sofia", lastName: "Paraan" };
    localStorage.setItem("adminInfo", JSON.stringify(updatedInfo));
    return updatedInfo;
  }

  return adminInfo;
};
