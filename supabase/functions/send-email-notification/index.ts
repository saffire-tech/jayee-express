import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "https://esm.sh/resend@2.0.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface EmailNotificationRequest {
  type: "new_order" | "order_status" | "new_message" | "low_stock";
  recipientUserId: string;
  data: {
    // For new_order
    orderId?: string;
    orderAmount?: number;
    country?: string;
    items?: Array<{ name: string; quantity: number; price: number }>;
    buyerName?: string;
    // For order_status
    status?: string;
    storeName?: string;
    // For new_message
    senderName?: string;
    messagePreview?: string;
    // For low_stock
    products?: Array<{ name: string; stock: number }>;
  };
}

const h = (s: unknown): string =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const getEmailContent = (type: string, data: EmailNotificationRequest["data"]) => {
  switch (type) {
    case "new_order":
      const itemsList = data.items?.map(i => `
        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #eee;">${h(i.name)}</td>
          <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: center;">${h(i.quantity)}</td>
          <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: right;">${data.country === "KE" ? "KSh " : "₵"}${h(Number(i.price).toLocaleString())}</td>
        </tr>
      `).join('') || '';
      
      return {
        subject: `🎉 New Order Received! - Order #${h(data.orderId?.slice(0, 8))}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="text-align: center; margin-bottom: 30px;">
              <h1 style="color: #f97316; margin: 0;">Jayee Express</h1>
              <p style="color: #666; margin-top: 5px;">Buy & Sell Locally in Ghana</p>
            </div>
            
            <div style="background: linear-gradient(135deg, #f97316, #ea580c); color: white; padding: 20px; border-radius: 12px; margin-bottom: 20px;">
              <h2 style="margin: 0 0 10px 0;">🎉 New Order Received!</h2>
              <p style="margin: 0; opacity: 0.9;">You have a new order from ${h(data.buyerName || 'a customer')}</p>
            </div>
            
            <div style="background: #f8f9fa; padding: 20px; border-radius: 12px; margin-bottom: 20px;">
              <h3 style="margin: 0 0 15px 0; color: #333;">Order Details</h3>
              <p style="margin: 5px 0;"><strong>Order ID:</strong> ${h(data.orderId?.slice(0, 8))}</p>
              <table style="width: 100%; border-collapse: collapse; margin-top: 15px;">
                <thead>
                  <tr style="background: #eee;">
                    <th style="padding: 10px; text-align: left;">Item</th>
                    <th style="padding: 10px; text-align: center;">Qty</th>
                    <th style="padding: 10px; text-align: right;">Price</th>
                  </tr>
                </thead>
                <tbody>
                  ${itemsList}
                </tbody>
                <tfoot>
                  <tr>
                    <td colspan="2" style="padding: 10px; font-weight: bold;">Total</td>
                    <td style="padding: 10px; text-align: right; font-weight: bold; color: #f97316;">${data.country === "KE" ? "KSh " : "₵"}${h(Number(data.orderAmount ?? 0).toLocaleString())}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
            
            <p style="color: #666; text-align: center;">Please check your seller dashboard to manage this order.</p>
            
            <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee;">
              <p style="color: #999; font-size: 12px;">Jayee Express - Buy & Sell Locally in Ghana</p>
            </div>
          </div>
        `
      };

    case "order_status":
      const statusColors: Record<string, string> = {
        confirmed: "#22c55e",
        processing: "#3b82f6",
        completed: "#8b5cf6",
        cancelled: "#ef4444"
      };
      const statusEmoji: Record<string, string> = {
        confirmed: "✅",
        processing: "🔄",
        completed: "🎉",
        cancelled: "❌"
      };
      
      return {
        subject: `Order Update - Your order is ${h(data.status)}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="text-align: center; margin-bottom: 30px;">
              <h1 style="color: #f97316; margin: 0;">Jayee Express</h1>
              <p style="color: #666; margin-top: 5px;">Buy & Sell Locally in Ghana</p>
            </div>
            
            <div style="background: ${statusColors[data.status || ''] || '#666'}; color: white; padding: 20px; border-radius: 12px; margin-bottom: 20px; text-align: center;">
              <h2 style="margin: 0 0 10px 0;">${statusEmoji[data.status || ''] || '📦'} Order ${h((data.status?.charAt(0).toUpperCase() ?? '') + (data.status?.slice(1) ?? ''))}</h2>
              <p style="margin: 0; opacity: 0.9;">Order #${h(data.orderId?.slice(0, 8))}</p>
            </div>
            
            <div style="background: #f8f9fa; padding: 20px; border-radius: 12px; margin-bottom: 20px;">
              <p style="margin: 5px 0;"><strong>Store:</strong> ${h(data.storeName)}</p>
              <p style="margin: 5px 0;"><strong>Status:</strong> <span style="color: ${statusColors[data.status || ''] || '#666'};">${h(data.status)}</span></p>
            </div>
            
            <p style="color: #666; text-align: center;">Check your purchase history for more details.</p>
            
            <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee;">
              <p style="color: #999; font-size: 12px;">Jayee Express - Buy & Sell Locally in Ghana</p>
            </div>
          </div>
        `
      };

    case "new_message":
      return {
        subject: `New message from ${h(data.senderName)}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="text-align: center; margin-bottom: 30px;">
              <h1 style="color: #f97316; margin: 0;">Jayee Express</h1>
              <p style="color: #666; margin-top: 5px;">Buy & Sell Locally in Ghana</p>
            </div>
            
            <div style="background: #3b82f6; color: white; padding: 20px; border-radius: 12px; margin-bottom: 20px;">
              <h2 style="margin: 0 0 10px 0;">💬 New Message</h2>
              <p style="margin: 0; opacity: 0.9;">You have a new message from ${h(data.senderName)}</p>
            </div>
            
            <div style="background: #f8f9fa; padding: 20px; border-radius: 12px; margin-bottom: 20px;">
              <p style="margin: 0; color: #333; font-style: italic;">"${h(data.messagePreview?.slice(0, 150))}${(data.messagePreview?.length || 0) > 150 ? '...' : ''}"</p>
            </div>
            
            <p style="color: #666; text-align: center;">Log in to Jayee Express to reply to this message.</p>
            
            <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee;">
              <p style="color: #999; font-size: 12px;">Jayee Express - Buy & Sell Locally in Ghana</p>
            </div>
          </div>
        `
      };

    case "low_stock":
      const productsList = data.products?.map(p => `
        <tr>
          <td style="padding: 10px; border-bottom: 1px solid #eee;">${h(p.name)}</td>
          <td style="padding: 10px; border-bottom: 1px solid #eee; text-align: center; color: ${p.stock === 0 ? '#ef4444' : '#f97316'}; font-weight: bold;">
            ${p.stock === 0 ? 'Out of Stock' : `${h(p.stock)} left`}
          </td>
        </tr>
      `).join('') || '';
      
      return {
        subject: `⚠️ Low Stock Alert for your products`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="text-align: center; margin-bottom: 30px;">
              <h1 style="color: #f97316; margin: 0;">Jayee Express</h1>
              <p style="color: #666; margin-top: 5px;">Buy & Sell Locally in Ghana</p>
            </div>
            
            <div style="background: #f97316; color: white; padding: 20px; border-radius: 12px; margin-bottom: 20px;">
              <h2 style="margin: 0 0 10px 0;">⚠️ Low Stock Alert</h2>
              <p style="margin: 0; opacity: 0.9;">Some of your products are running low on stock</p>
            </div>
            
            <div style="background: #f8f9fa; padding: 20px; border-radius: 12px; margin-bottom: 20px;">
              <table style="width: 100%; border-collapse: collapse;">
                <thead>
                  <tr style="background: #eee;">
                    <th style="padding: 10px; text-align: left;">Product</th>
                    <th style="padding: 10px; text-align: center;">Stock Status</th>
                  </tr>
                </thead>
                <tbody>
                  ${productsList}
                </tbody>
              </table>
            </div>
            
            <p style="color: #666; text-align: center;">Please restock these products to avoid missing sales.</p>
            
            <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee;">
              <p style="color: #999; font-size: 12px;">Jayee Express - Buy & Sell Locally in Ghana</p>
            </div>
          </div>
        `
      };

    default:
      return { subject: "Notification from Jayee Express", html: "<p>You have a new notification.</p>" };
  }
};

const getPlainTextBody = (type: string, data: EmailNotificationRequest["data"]): string => {
  switch (type) {
    case "new_order":
      return `New order from ${data.buyerName || 'a customer'} - ${data.country === "KE" ? "KSh " : "₵"}${data.orderAmount?.toLocaleString()}`;
    case "order_status":
      return `Your order #${data.orderId?.slice(0, 8)} from ${data.storeName} is now ${data.status}`;
    case "new_message":
      return `${data.senderName}: ${data.messagePreview?.slice(0, 100)}`;
    case "low_stock":
      return `${data.products?.length || 0} products are running low on stock`;
    default:
      return "You have a new notification";
  }
};

const handler = async (req: Request): Promise<Response> => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Require authentication: either a valid user JWT or the service role key
    const authHeader = req.headers.get("Authorization") || "";
    const bearer = authHeader.replace(/^Bearer\s+/i, "");
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";

    const isServiceRole = !!serviceRoleKey && bearer === serviceRoleKey;
    let callerUserId: string | null = null;
    if (!isServiceRole) {
      if (!authHeader) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }
      const authClient = createClient(supabaseUrl, anonKey, {
        global: { headers: { Authorization: authHeader } },
        auth: { persistSession: false },
      });
      const { data: u, error: uErr } = await authClient.auth.getUser();
      if (uErr || !u?.user) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }
      callerUserId = u.user.id;
    }

    const { type, recipientUserId, data }: EmailNotificationRequest = await req.json();

    console.log(`Processing ${type} email notification for user ${recipientUserId}`);

    // Create Supabase client with service role to access auth.users
    const supabaseAdmin = createClient(
      supabaseUrl,
      serviceRoleKey,
      { auth: { autoRefreshToken: false, persistSession: false } }
    );

    // Authorization allow-list for user-initiated calls
    if (!isServiceRole && callerUserId && callerUserId !== recipientUserId) {
      let allowed = false;
      if (type === "new_order" && data?.orderId) {
        // Caller (buyer) just created this order; recipient must be the store owner
        const { data: order } = await supabaseAdmin
          .from("orders")
          .select("buyer_id, store_id, stores!inner(user_id)")
          .eq("id", data.orderId)
          .maybeSingle();
        const storeOwner = (order as { stores?: { user_id?: string } } | null)?.stores?.user_id;
        const buyerId = (order as { buyer_id?: string } | null)?.buyer_id;
        allowed = !!order && buyerId === callerUserId && storeOwner === recipientUserId;
        if (allowed) {
          const { data: full } = await supabaseAdmin.from("orders")
            .select("total_amount, country, order_items(quantity, price, products(name))").eq("id", data.orderId).maybeSingle();
          const { data: buyer } = await supabaseAdmin.from("public_profiles").select("full_name").eq("user_id", callerUserId).maybeSingle();
          const f = full as { total_amount?: number; country?: string; order_items?: Array<{ quantity: number; price: number; products?: { name?: string } | null }> } | null;
          Object.assign(data, {
            buyerName: (buyer as { full_name?: string } | null)?.full_name || "a customer",
            orderAmount: Number(f?.total_amount ?? 0),
            country: f?.country === "KE" ? "KE" : "GH",
            items: (f?.order_items || []).map((i) => ({ name: i.products?.name || "Item", quantity: i.quantity, price: Number(i.price) })),
          });
        }
      } else if (type === "order_status" && data?.orderId) {
        // Caller is the store owner updating the order; recipient must be the buyer
        const { data: order } = await supabaseAdmin
          .from("orders")
          .select("buyer_id, store_id, stores!inner(user_id)")
          .eq("id", data.orderId)
          .maybeSingle();
        const storeOwner = (order as { stores?: { user_id?: string } } | null)?.stores?.user_id;
        const buyerId = (order as { buyer_id?: string } | null)?.buyer_id;
        allowed = !!order && storeOwner === callerUserId && buyerId === recipientUserId;
        if (allowed) {
          const { data: full } = await supabaseAdmin.from("orders").select("status, stores(name)").eq("id", data.orderId).maybeSingle();
          const f = full as { status?: string; stores?: { name?: string } | null } | null;
          Object.assign(data, { status: f?.status, storeName: f?.stores?.name || "the shop" });
        }
      } else if (type === "new_message") {
        // Caller must have sent a message to recipient
        const { data: msg } = await supabaseAdmin
          .from("messages")
          .select("id, content, media_type")
          .eq("sender_id", callerUserId)
          .eq("receiver_id", recipientUserId)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        allowed = !!msg;
        if (msg) {
          const { data: sender } = await supabaseAdmin.from("public_profiles").select("full_name").eq("user_id", callerUserId).maybeSingle();
          const m = msg as { content?: string | null; media_type?: string | null };
          Object.assign(data, {
            senderName: (sender as { full_name?: string } | null)?.full_name || "someone",
            messagePreview: m.content?.trim() || (m.media_type ? "Sent an attachment" : "New message"),
          });
        }
      }
      // low_stock is restricted to service role (seller-side server jobs)

      if (!allowed) {
        console.warn(`Forbidden email: caller=${callerUserId} -> recipient=${recipientUserId} type=${type}`);
        return new Response(
          JSON.stringify({ error: "Forbidden: not authorized to notify this user" }),
          { status: 403, headers: { "Content-Type": "application/json", ...corsHeaders } }
        );
      }
    }


    // Get user email from auth.users
    const { data: userData, error: userError } = await supabaseAdmin.auth.admin.getUserById(recipientUserId);

    if (userError || !userData?.user?.email) {
      console.error("Error fetching user email:", userError);
      return new Response(
        JSON.stringify({ error: "Could not fetch user email" }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const recipientEmail = userData.user.email;
    const emailContent = getEmailContent(type, data);

    console.log(`Sending ${type} email`);

    const emailResponse = await resend.emails.send({
      from: "Jayee Express <support@jayeeexpress.com>",
      to: [recipientEmail],
      subject: emailContent.subject,
      html: emailContent.html,
    });

    console.log("Email sent");

    // Log notification to database
    const { error: logError } = await supabaseAdmin
      .from("notifications")
      .insert({
        user_id: recipientUserId,
        type: type,
        channel: "email",
        title: emailContent.subject,
        body: getPlainTextBody(type, data),
        data: { ...data, emailId: emailResponse?.data?.id },
        is_read: false,
      });

    if (logError) {
      console.error("Error logging notification:", logError);
    }

    return new Response(JSON.stringify({ success: true, emailResponse }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (error: any) {
    console.error("Error in send-email-notification function:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);
