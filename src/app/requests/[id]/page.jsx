import { RequestDetailsClient } from "@/components/request-details-client";

export const metadata = { title: "Request Details | ReturnDesk" };

export default async function RequestDetailsPage({ params }) {
  const { id } = await params;
  return <RequestDetailsClient id={id} />;
}
