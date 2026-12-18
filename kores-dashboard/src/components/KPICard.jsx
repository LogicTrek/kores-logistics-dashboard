import React from 'react';

export default function KPICard({ title, value, subtitle, icon: Icon, iconColor = '#3478F6', trend }) {
  return (
    <div className="card p-5 flex flex-col gap-3 hover:shadow-md transition-shadow duration-200">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium text-text-secondary uppercase tracking-wider">{title}</p>
          <p className="text-3xl font-semibold text-text-primary mt-1">
            {value != null ? value : <span className="text-gray-300">—</span>}
          </p>
        </div>
        {Icon && (
          <div
            className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
            style={{ backgroundColor: `${iconColor}18` }}
          >
            <Icon size={20} style={{ color: iconColor }} />
          </div>
        )}
      </div>
      {subtitle && (
        <p className="text-xs text-text-secondary">{subtitle}</p>
      )}
    </div>
  );
}
