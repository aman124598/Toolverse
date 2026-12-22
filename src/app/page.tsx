'use client';

import SiteHeader from '@/components/SiteHeader';

import { useState, useRef, MouseEvent } from 'react';
import { allTools } from '@/config/tools';
import Link from 'next/link';

// Aceternity-style Card with spotlight effect
function SpotlightCard({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  const divRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [opacity, setOpacity] = useState(0);

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!divRef.current) return;
    const rect = divRef.current.getBoundingClientRect();
    setPosition({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  };

  return (
    <div
      ref={divRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setOpacity(1)}
      onMouseLeave={() => setOpacity(0)}
      className={`relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-b from-white/5 to-transparent backdrop-blur-sm ${className}`}
    >
      <div
        className="pointer-events-none absolute -inset-px opacity-0 transition-opacity duration-500"
        style={{
          opacity,
          background: `radial-gradient(600px circle at ${position.x}px ${position.y}px, rgba(255,255,255,0.1), transparent 40%)`,
        }}
      />
      {children}
    </div>
  );
}

// Popular tools to showcase
const popularTools = [
  { slug: 'compress-pdf', name: 'Compress PDF', icon: '📄', desc: 'Reduce PDF file size' },
  { slug: 'merge-pdf', name: 'Merge PDF', icon: '📑', desc: 'Combine multiple PDFs' },
  { slug: 'password-generator', name: 'Password Generator', icon: '🔐', desc: 'Create secure passwords' },
  { slug: 'word-counter', name: 'Word Counter', icon: '📊', desc: 'Count words & characters' },
  { slug: 'json-formatter', name: 'JSON Formatter', icon: '{ }', desc: 'Format & validate JSON' },
  { slug: 'color-picker', name: 'Color Picker', icon: '🎨', desc: 'Pick & convert colors' },
  { slug: 'emi-calculator', name: 'EMI Calculator', icon: '🏦', desc: 'Calculate loan EMI' },
  { slug: 'unit-converter', name: 'Unit Converter', icon: '📐', desc: 'Convert common units' },
];

// Feature boxes
const features = [
  { title: 'No Sign-up Required', desc: 'Start using any tool instantly without creating an account', icon: '🚀' },
  { title: 'File Processing', desc: 'Some PDF tools upload files to the server for processing.', icon: '🔒' },
  { title: 'Completely Free', desc: 'All tools are free to use with no hidden charges', icon: '💎' },
  { title: 'Works Offline', desc: 'Most tools work without internet after the page loads', icon: '📡' },
];

// Tool categories for quick access
const categories = Object.entries(allTools).map(([name, category]) => ({
  name, icon: category.icon, count: category.tools.length,
}));
const totalTools = categories.reduce((sum, category) => sum + category.count, 0);

export default function HomePage() {
  return (
    <div className="min-h-screen bg-background text-white overflow-x-clip">
      <div className="site-backdrop" aria-hidden="true" />
      <div className="relative z-10">
        <SiteHeader />

        {/* Hero Section */}
        <section className="pt-16 sm:pt-24 pb-12 px-5">
          <div className="max-w-5xl mx-auto text-center">
            {/* Badge */}
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-white/5 rounded-full border border-white/10 mb-8">
              <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
              <span className="text-sm text-gray-300">{totalTools} Free Tools • No Sign-up Required</span>
            </div>

            {/* Title */}
            <h1 className="text-5xl md:text-7xl font-bold tracking-tight mb-6 leading-[1.1]">
              <span className="bg-gradient-to-b from-white to-slate-200 bg-clip-text text-transparent">
                Every tool you need
              </span>
              <br />
              <span className="bg-gradient-to-r from-accent via-teal-200 to-[#90baff] bg-clip-text text-transparent">
                in one place
              </span>
            </h1>

            {/* Subtitle */}
            <p className="text-lg text-gray-400 max-w-xl mx-auto mb-10">
              Free online tools for PDFs, calculations, text formatting, code formatting, and more.
            </p>

            {/* CTA Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                href="/tools"
                className="px-8 py-4 brand-action font-semibold text-lg hover:bg-gray-200 transition-all hover:scale-105"
              >
                Explore All Tools
              </Link>
              <Link
                href="#popular"
                className="px-8 py-4 bg-white/5 border border-white/10 rounded-xl font-medium hover:bg-white/10 transition-colors"
              >
                View Popular Tools
              </Link>
            </div>
          </div>
        </section>

        {/* Popular Tools Section */}
        <section id="popular" className="scroll-mt-16 py-12 px-6">
          <div className="max-w-7xl mx-auto">
            <div className="text-center mb-12">
              <h2 className="text-3xl md:text-4xl font-bold mb-4">Popular Tools</h2>
              <p className="text-gray-400">Quick access to everyday tasks</p>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {popularTools.map((tool) => (
                <Link key={tool.slug} href={`/${tool.slug}`}>
                  <SpotlightCard className="group h-full">
                    <div className="p-6">
                      <div className={`w-12 h-12 rounded-xl brand-tile flex items-center justify-center text-xl mb-4 group-hover:scale-110 transition-transform`}>
                        {tool.icon}
                      </div>
                      <h3 className="font-semibold text-lg text-white mb-1">{tool.name}</h3>
                      <p className="text-sm text-gray-400">{tool.desc}</p>
                    </div>
                  </SpotlightCard>
                </Link>
              ))}
            </div>

            <div className="text-center mt-10">
              <Link
                href="/tools"
                className="inline-flex items-center gap-2 text-gray-400 hover:text-white transition-colors"
              >
                View all {totalTools} tools
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                </svg>
              </Link>
            </div>
          </div>
        </section>

        {/* Categories Section */}
        <section className="py-20 px-6 bg-white/[0.01]">
          <div className="max-w-7xl mx-auto">
            <div className="text-center mb-12">
              <h2 className="text-3xl md:text-4xl font-bold mb-4">Browse by Category</h2>
              <p className="text-gray-400">Find the right tool for your needs</p>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {categories.map((cat) => (
                <Link key={cat.name} href={`/tools?category=${encodeURIComponent(cat.name)}`}>
                  <SpotlightCard className="group">
                    <div className="p-6 flex items-center gap-4">
                      <div className={`w-14 h-14 rounded-2xl brand-tile flex items-center justify-center text-2xl group-hover:scale-110 transition-transform`}>
                        {cat.icon}
                      </div>
                      <div className="flex-1">
                        <h3 className="font-semibold text-lg text-white">{cat.name}</h3>
                        <p className="text-sm text-gray-400">{cat.count} {cat.count === 1 ? 'tool' : 'tools'}</p>
                      </div>
                      <svg className="w-5 h-5 text-gray-500 group-hover:text-white group-hover:translate-x-1 transition-all" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </div>
                  </SpotlightCard>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section className="py-20 px-6">
          <div className="max-w-7xl mx-auto">
            <div className="text-center mb-12">
              <h2 className="text-3xl md:text-4xl font-bold mb-4">Why Toolverse?</h2>
              <p className="text-gray-400">Built for simplicity and speed</p>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {features.map((feature) => (
                <div key={feature.title} className="p-6 bg-white/[0.02] rounded-2xl border border-white/5">
                  <div className="text-3xl mb-4">{feature.icon}</div>
                  <h3 className="font-semibold text-lg text-white mb-2">{feature.title}</h3>
                  <p className="text-sm text-gray-400">{feature.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="py-20 px-6">
          <div className="max-w-4xl mx-auto">
            <SpotlightCard>
              <div className="p-12 text-center">
                <h2 className="text-3xl md:text-4xl font-bold mb-4">Ready to get started?</h2>
                <p className="text-gray-400 mb-8 max-w-xl mx-auto">
                  Browse our complete collection of free online tools and find the perfect one for your task.
                </p>
                <Link
                  href="/tools"
                  className="inline-flex items-center gap-2 px-8 py-4 brand-action font-semibold text-lg hover:opacity-90 transition-all"
                >
                  Explore All Tools
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                  </svg>
                </Link>
              </div>
            </SpotlightCard>
          </div>
        </section>

        {/* Footer */}
        <footer className="border-t border-white/5 py-12 px-6">
          <div className="max-w-7xl mx-auto">
            <div className="flex flex-col md:flex-row items-center justify-between gap-6">
              <div className="text-center md:text-left">
                <div className="font-bold text-xl mb-2">Toolverse</div>
                <p className="text-sm text-gray-400">Free online tools for everyone</p>
              </div>
              <div className="flex items-center gap-8 text-sm text-gray-400">
                <Link href="/tools" className="hover:text-white transition-colors">All Tools</Link>
              </div>
            </div>
            <div className="mt-8 pt-8 border-t border-white/5 text-center text-sm text-gray-500">
              © 2026 Toolverse. All rights reserved.
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
