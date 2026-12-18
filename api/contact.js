
module.exports = async function handler(req, res) {

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({
      success: false
    });
  }

  try {

    const data = typeof req.body === "string"
      ? JSON.parse(req.body)
      : req.body;

    if (!data || typeof data !== "object") {
      return res.status(400).json({
        success: false
      });
    }

    const {
      type,
      name,
      email,
      phone,
      location,
      date1,
      time1,
      date2,
      time2,
      goal,
      message,
      consent,
      website
    } = data;

    // 迷惑送信対策
    if (website) {
      return res.status(400).json({
        success: false
      });
    }

    // 入力内容の確認
    if (
      typeof name !== "string" ||
      !name.trim() ||
      name.length > 100 ||
      typeof email !== "string" ||
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      consent !== "yes" ||
      location !== "大通店"
    ) {
      return res.status(400).json({
        success: false
      });
    }

    const allowedTypes = [
      "体験トレーニング予約",
      "90日卒業プログラムについて",
      "通常パーソナルについて",
      "その他のお問い合わせ"
    ];

    if (!allowedTypes.includes(type)) {
      return res.status(400).json({
        success: false
      });
    }

    if (
      type === "体験トレーニング予約" &&
      (!date1 || !time1)
    ) {
      return res.status(400).json({
        success: false
      });
    }

    if (
      Boolean(date1) !== Boolean(time1) ||
      Boolean(date2) !== Boolean(time2)
    ) {
      return res.status(400).json({
        success: false
      });
    }

    const fields = [
      [phone, 30],
      [date1, 10],
      [time1, 5],
      [date2, 10],
      [time2, 5],
      [goal, 100],
      [message, 2000]
    ];

    if (fields.some(([value, max]) =>
      value != null &&
      (typeof value !== "string" || value.length > max)
    )) {
      return res.status(400).json({
        success: false
      });
    }

    if (
      !process.env.RESEND_API_KEY ||
      !process.env.RESEND_FROM_EMAIL
    ) {
      return res.status(503).json({
        success: false
      });
    }

    // メール本文
    const mailText = `
RESET公式ホームページから
新しいお問い合わせが届きました。

━━━━━━━━━━━━━━━━━━
お問い合わせ内容
━━━━━━━━━━━━━━━━━━

■ お問い合わせ種別
${type}

■ お名前
${name}

■ メールアドレス
${email}

■ 電話番号
${phone || "未入力"}

■ 希望店舗
${location}

■ 第1希望日時
${date1 || "未入力"} ${time1 || ""}

■ 第2希望日時
${date2 || "未入力"} ${time2 || ""}

■ トレーニングの目的
${goal || "未入力"}

■ ご質問・ご要望
${message || "なし"}

■ 個人情報の取り扱い
同意済み

━━━━━━━━━━━━━━━━━━

お客様へご連絡のうえ、
日程調整を行ってください。

RESET PERSONAL TRAINING
公式ホームページ
`;

    // Resendを利用したメール送信
    const response = await fetch(
      "https://api.resend.com/emails",
      {
        method: "POST",

        headers: {
          "Authorization":
            `Bearer ${process.env.RESEND_API_KEY}`,

          "Content-Type": "application/json"
        },

        body: JSON.stringify({

          from: process.env.RESEND_FROM_EMAIL,

          to: ["kai612kotoni@gmail.com"],

          reply_to: email,

          subject:
            `【RESET】新規お問い合わせ｜${type}`,

          text: mailText

        }),

        signal: AbortSignal.timeout(10000)
      }
    );

    if (!response.ok) {

      console.error(
        "Resend delivery error:",
        response.status
      );

      return res.status(502).json({
        success: false
      });

    }

    return res.status(200).json({
      success: true
    });

  } catch (error) {

    console.error("Contact API error");

    return res.status(500).json({
      success: false
    });

  }

};
