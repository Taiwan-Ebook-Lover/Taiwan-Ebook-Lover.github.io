import { faCircleExclamation } from '@fortawesome/free-solid-svg-icons/faCircleExclamation';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import type { ReactNode } from 'react';

/** Takes the place of the results when there are none to show. */
const SearchNotice = ({ children }: { children: ReactNode }) => (
  <p role="alert" className="m-auto p-[1rem] text-lg">
    <FontAwesomeIcon icon={faCircleExclamation} className="mr-[0.5rem] text-warning" />
    {children}
  </p>
);

export default SearchNotice;
