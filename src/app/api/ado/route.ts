import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { url, pat, method = "GET", data } = body;

    if (!url || !pat) {
      return NextResponse.json(
        { error: "URL and PAT are required." },
        { status: 400 }
      );
    }

    const authHeader = `Basic ${Buffer.from(`:${pat}`).toString("base64")}`;

    const fetchOptions: RequestInit = {
      method,
      headers: {
        Authorization: authHeader,
        "Content-Type": "application/json",
      },
      ...((method === "POST" || method === "PATCH" || method === "PUT") && data
        ? { body: JSON.stringify(data) }
        : {}),
    };

    const response = await fetch(url, fetchOptions);

    if (!response.ok) {
      const text = await response.text();
      return NextResponse.json(
        { error: `ADO API Error: ${response.statusText}`, details: text },
        { status: response.status }
      );
    }

    // Attempt to parse JSON, or return text if not JSON
    const contentType = response.headers.get("content-type");
    if (contentType && contentType.includes("application/json")) {
      const jsonResponse = await response.json();
      return NextResponse.json(jsonResponse, { status: 200 });
    } else {
      const textResponse = await response.text();
      return NextResponse.json({ data: textResponse }, { status: 200 });
    }
  } catch (error: any) {
    return NextResponse.json(
      { error: "Internal Server Error", details: error.message },
      { status: 500 }
    );
  }
}
