"use client";

import { useEffect, useRef } from "react";

interface Hexagon {
    x: number;
    y: number;
    size: number;
    opacity: number;
    targetOpacity: number;
    opacitySpeed: number;
}

interface Node {
    x: number;
    y: number;
    radius: number;
    glowRadius: number;
    pulsePhase: number;
    pulseSpeed: number;
}

export function HexagonBackground() {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const animFrameRef = useRef<number>(0);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        let hexagons: Hexagon[] = [];
        let nodes: Node[] = [];
        let width = 0;
        let height = 0;

        function resize() {
            if (!canvas) return;
            width = canvas.width = window.innerWidth;
            height = canvas.height = window.innerHeight;
            generateHexagons();
        }

        function generateHexagons() {
            hexagons = [];
            nodes = [];

            const HEX_SIZE = 110;
            const HEX_W = HEX_SIZE * 2;
            const HEX_H = Math.sqrt(3) * HEX_SIZE;
            const cols = Math.ceil(width / HEX_W) + 2;
            const rows = Math.ceil(height / HEX_H) + 2;

            for (let row = -1; row < rows; row++) {
                for (let col = -1; col < cols; col++) {
                    const xOffset = row % 2 === 0 ? 0 : HEX_W * 0.75;
                    const x = col * HEX_W * 0.75 + xOffset - HEX_SIZE * 0.5;
                    const y = row * HEX_H * 0.5 - HEX_SIZE * 0.3;

                    // Skip some hexagons for a scattered look (like the reference image)
                    if (Math.random() < 0.35) continue;

                    hexagons.push({
                        x,
                        y,
                        size: HEX_SIZE,
                        opacity: Math.random() * 0.3 + 0.05,
                        targetOpacity: Math.random() * 0.35 + 0.05,
                        opacitySpeed: Math.random() * 0.003 + 0.001,
                    });

                    // Add glowing nodes at hexagon corners
                    const corners = getHexCorners(x, y, HEX_SIZE);
                    for (const corner of corners) {
                        if (Math.random() < 0.25) {
                            nodes.push({
                                x: corner.x,
                                y: corner.y,
                                radius: 3,
                                glowRadius: 12 + Math.random() * 8,
                                pulsePhase: Math.random() * Math.PI * 2,
                                pulseSpeed: 0.02 + Math.random() * 0.02,
                            });
                        }
                    }
                }
            }
        }

        function getHexCorners(
            x: number,
            y: number,
            size: number
        ): { x: number; y: number }[] {
            const corners = [];
            for (let i = 0; i < 6; i++) {
                const angle = (Math.PI / 180) * (60 * i - 30);
                corners.push({
                    x: x + size * Math.cos(angle),
                    y: y + size * Math.sin(angle),
                });
            }
            return corners;
        }

        function drawHex(hex: Hexagon, time: number) {
            if (!ctx) return;
            const corners = getHexCorners(hex.x, hex.y, hex.size);

            // Breathing opacity
            hex.opacity += (hex.targetOpacity - hex.opacity) * hex.opacitySpeed;
            if (Math.abs(hex.opacity - hex.targetOpacity) < 0.005) {
                hex.targetOpacity = Math.random() * 0.35 + 0.05;
            }

            ctx.beginPath();
            ctx.moveTo(corners[0].x, corners[0].y);
            for (let i = 1; i < 6; i++) {
                ctx.lineTo(corners[i].x, corners[i].y);
            }
            ctx.closePath();

            // Stroke with glowing cyan/blue line
            const alpha = hex.opacity;
            ctx.strokeStyle = `rgba(100, 200, 255, ${alpha})`;
            ctx.lineWidth = 1;
            ctx.shadowColor = `rgba(80, 180, 255, ${alpha * 0.8})`;
            ctx.shadowBlur = 6;
            ctx.stroke();
            ctx.shadowBlur = 0;

            // Occasionally fill with very subtle glow
            if (alpha > 0.25) {
                const gradient = ctx.createRadialGradient(
                    hex.x,
                    hex.y,
                    0,
                    hex.x,
                    hex.y,
                    hex.size
                );
                gradient.addColorStop(0, `rgba(50, 120, 200, ${alpha * 0.08})`);
                gradient.addColorStop(1, `rgba(10, 40, 100, 0)`);
                ctx.fillStyle = gradient;
                ctx.fill();
            }
        }

        function drawNode(node: Node, time: number) {
            if (!ctx) return;
            node.pulsePhase += node.pulseSpeed;
            const pulse = (Math.sin(node.pulsePhase) + 1) / 2; // 0..1
            const currentRadius = node.radius + pulse * 2;
            const currentGlow = node.glowRadius + pulse * 10;
            const alpha = 0.6 + pulse * 0.4;

            // Outer glow
            const glowGrad = ctx.createRadialGradient(
                node.x,
                node.y,
                0,
                node.x,
                node.y,
                currentGlow
            );
            glowGrad.addColorStop(0, `rgba(150, 230, 255, ${alpha * 0.5})`);
            glowGrad.addColorStop(0.4, `rgba(100, 180, 255, ${alpha * 0.2})`);
            glowGrad.addColorStop(1, `rgba(50, 100, 200, 0)`);
            ctx.fillStyle = glowGrad;
            ctx.beginPath();
            ctx.arc(node.x, node.y, currentGlow, 0, Math.PI * 2);
            ctx.fill();

            // Core dot
            const coreGrad = ctx.createRadialGradient(
                node.x - currentRadius * 0.3,
                node.y - currentRadius * 0.3,
                0,
                node.x,
                node.y,
                currentRadius
            );
            coreGrad.addColorStop(0, `rgba(230, 250, 255, ${alpha})`);
            coreGrad.addColorStop(0.5, `rgba(160, 220, 255, ${alpha * 0.9})`);
            coreGrad.addColorStop(1, `rgba(80, 160, 220, ${alpha * 0.7})`);
            ctx.fillStyle = coreGrad;
            ctx.beginPath();
            ctx.arc(node.x, node.y, currentRadius, 0, Math.PI * 2);
            ctx.fill();
        }

        function draw(time: number) {
            if (!ctx || !canvas) return;

            // Deep navy background gradient
            const bgGrad = ctx.createLinearGradient(0, 0, width, height);
            bgGrad.addColorStop(0, "#05163a");
            bgGrad.addColorStop(0.5, "#071e4a");
            bgGrad.addColorStop(1, "#0a2060");
            ctx.fillStyle = bgGrad;
            ctx.fillRect(0, 0, width, height);

            // Extra overlay gradient (bottom-right lighter as in the reference)
            const overlayGrad = ctx.createRadialGradient(
                width * 0.8,
                height * 0.6,
                0,
                width * 0.8,
                height * 0.6,
                width * 0.6
            );
            overlayGrad.addColorStop(0, "rgba(15, 60, 130, 0.4)");
            overlayGrad.addColorStop(1, "rgba(5, 15, 50, 0)");
            ctx.fillStyle = overlayGrad;
            ctx.fillRect(0, 0, width, height);

            for (const hex of hexagons) drawHex(hex, time);
            for (const node of nodes) drawNode(node, time);

            animFrameRef.current = requestAnimationFrame(draw);
        }

        resize();
        window.addEventListener("resize", resize);
        animFrameRef.current = requestAnimationFrame(draw);

        return () => {
            window.removeEventListener("resize", resize);
            cancelAnimationFrame(animFrameRef.current);
        };
    }, []);

    return (
        <canvas
            ref={canvasRef}
            className="fixed inset-0 w-full h-full pointer-events-none"
            style={{ zIndex: 0 }}
            aria-hidden="true"
        />
    );
}
