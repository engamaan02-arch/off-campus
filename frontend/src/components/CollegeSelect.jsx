import React from 'react';
import { PUNE_COLLEGES } from '../lib/constants';
import SearchableSelect from './SearchableSelect';

export default function CollegeSelect({
  value = '',
  onChange,
  placeholder = 'Search your college or university…',
  required = false,
}) {
  return (
    <SearchableSelect
      options={PUNE_COLLEGES}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      searchPlaceholder="Type DY Patil, Akurdi, Talegaon, MIT, Symbiosis…"
      otherLabel="Other (Enter college / university manually)"
      customPlaceholder="Type your exact college or university name"
      required={required}
    />
  );
}
