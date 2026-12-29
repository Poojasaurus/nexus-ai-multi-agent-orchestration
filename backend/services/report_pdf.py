"""PDF report export builder for completed or in-progress NEXUS AI tasks using ReportLab."""

from __future__ import annotations

import io
from html import escape
from typing import List

from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from models.db_models import Task


def build_task_pdf_bytes(task: Task) -> bytes:
    """Render a clean, structured PDF report of a NEXUS AI multi-agent task into in-memory bytes."""
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=letter,
        leftMargin=0.65 * inch,
        rightMargin=0.65 * inch,
        topMargin=0.6 * inch,
        bottomMargin=0.6 * inch,
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "NexusTitle",
        parent=styles["Heading1"],
        fontSize=17,
        textColor=colors.HexColor("#5B21B6"),
        spaceAfter=6,
    )
    section_style = ParagraphStyle(
        "NexusSection",
        parent=styles["Heading2"],
        fontSize=11.5,
        textColor=colors.HexColor("#0F172A"),
        spaceBefore=12,
        spaceAfter=4,
    )
    body_style = ParagraphStyle(
        "NexusBody",
        parent=styles["BodyText"],
        fontSize=9.2,
        leading=13,
        textColor=colors.HexColor("#1E293B"),
    )

    story: List[object] = []
    story.append(Paragraph(f"NEXUS AI — Multi-Agent Orchestration Report", title_style))
    created_str = task.created_at.strftime("%Y-%m-%d %H:%M:%S UTC") if task.created_at else "N/A"
    completed_str = task.completed_at.strftime("%Y-%m-%d %H:%M:%S UTC") if task.completed_at else "Pending"

    story.append(
        Paragraph(
            f"<b>Task Title:</b> {escape(task.title)}<br/>"
            f"<b>Task ID:</b> {escape(task.id)} | <b>Status:</b> {escape(task.status.upper())} | "
            f"<b>Duration:</b> {task.execution_time_ms / 1000.0:.2f}s<br/>"
            f"<b>Created:</b> {created_str} | <b>Completed:</b> {completed_str}<br/>"
            f"<b>Agents Involved:</b> {escape(', '.join(task.agents_involved or []) or 'None')}",
            body_style,
        )
    )
    story.append(Spacer(1, 8))

    story.append(Paragraph("1. Original User Request", section_style))
    story.append(Paragraph(escape(task.description).replace("\n", "<br/>"), body_style))

    subtasks = task.subtasks_json or []
    if subtasks:
        story.append(Paragraph("2. Supervisor Decomposition Plan", section_style))
        for idx, sub in enumerate(subtasks, start=1):
            story.append(Paragraph(f"{idx}. {escape(str(sub))}", body_style))

    executions = task.executions or []
    story.append(Paragraph(f"3. Agent Execution Log ({len(executions)} step(s))", section_style))
    if executions:
        rows = [["Agent", "Status", "Duration", "Output Summary"]]
        for ex in executions:
            snippet = escape((ex.output or "")[:240]).replace("\n", " ")
            rows.append([ex.agent_id.upper(), ex.status, f"{ex.execution_time:.0f} ms", Paragraph(snippet, body_style)])
        tbl = Table(rows, colWidths=[1.05 * inch, 0.9 * inch, 0.9 * inch, 4.25 * inch])
        tbl.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1E1B4B")),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
                ]
            )
        )
        story.append(tbl)
    else:
        story.append(Paragraph("No agent steps recorded yet.", body_style))

    approvals = task.approvals or []
    if approvals:
        story.append(Paragraph("4. Human-in-the-Loop Approval Decisions", section_style))
        for ap in approvals:
            story.append(
                Paragraph(
                    f"- [{escape(ap.status.upper())}] <b>{escape(ap.agent_id)} Agent:</b> {escape(ap.action)} — {escape(ap.reason)}",
                    body_style,
                )
            )

    story.append(Paragraph("5. Final Consolidated Output", section_style))
    if task.final_result:
        for para in task.final_result.splitlines():
            clean_p = para.strip()
            if clean_p:
                story.append(Paragraph(escape(clean_p), body_style))
    elif task.error_message:
        story.append(Paragraph(f"<b>Execution Stopped / Error:</b> {escape(task.error_message)}", body_style))
    else:
        story.append(Paragraph("Final output not yet generated.", body_style))

    doc.build(story)
    return buf.getvalue()
